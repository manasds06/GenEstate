"""
GenEstate - RAG Pipeline Orchestrator

The bridge between the Knowledge Base and Gemini Pro.
This is where retrieval meets generation.

Flow:
    1. Accept a user request (e.g., "Write an MLS description for this property")
    2. Retrieve relevant context from the knowledge base via semantic search
    3. Assemble a structured prompt with system instructions + retrieved context
    4. Call Gemini Pro with the grounded prompt
    5. Return structured output

CRITICAL DESIGN PRINCIPLE:
    Gemini Pro generates NOTHING from its own training data.
    Every claim, style choice, and detail must be grounded in retrieved context.
    If the context doesn't support it, the model should not say it.
"""

import logging
from dataclasses import dataclass, field
from enum import Enum

from google.genai import types
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.knowledge import DocType
from app.services.gemini import AIServiceError, ai_error, client, warn_if_rerouted
from app.services.knowledge_base import retrieve

logger = logging.getLogger("genestate.rag_pipeline")
settings = get_settings()



# =============================================================================
# PROMPT TEMPLATES
# =============================================================================
# Each AI feature has a system prompt that constrains Gemini to use ONLY
# the retrieved context. This is how we prevent hallucination.

SYSTEM_PROMPTS: dict[str, str] = {
    # -------------------------------------------------------------------------
    # MLS Description Generator
    # -------------------------------------------------------------------------
    "mls_description": """You are a professional real estate copywriter specializing in the Greater Toronto Area (GTA) market.
Your job is to write MLS (Multiple Listing Service) property descriptions.

RULES:
- Use ONLY the facts provided in [PROPERTY DATA] below. Do NOT invent features.
- Match the tone and style of the [REFERENCE DESCRIPTIONS] provided.
- Include specific details: square footage, bed/bath count, lot size, upgrades.
- Highlight unique selling points that differentiate this property.
- Use active, compelling language. Avoid clichés like "won't last long".
- Keep the description between 150-300 words.
- If the HOA context mentions restrictions, do NOT mention prohibited uses.
- Use Canadian real estate conventions: prices in $CAD, property types (detached, semi-detached, townhouse, condo).
- If [CURRENT MARKET DATA] is provided, you may quote one figure from it exactly. Do NOT describe trends, demand or timing, or predict anything.

STRUCTURE:
1. Opening hook (one compelling sentence)
2. Key features and upgrades
3. Outdoor space / lot details
4. Neighborhood / location highlights (reference GTA geography if relevant)
5. Closing call-to-action""",

    # -------------------------------------------------------------------------
    # Instagram Caption Generator
    # -------------------------------------------------------------------------
    "instagram_caption": """You are a social media expert for luxury real estate.
Your job is to write Instagram captions that drive engagement and inquiries.

RULES:
- Use ONLY the property facts from [PROPERTY DATA]. Do NOT invent amenities.
- Match the energy and style of the [REFERENCE CAPTIONS] provided.
- Include 1-2 relevant emojis per line (not excessive).
- Add a clear call-to-action (DM, link in bio, etc.).
- Include 5-8 relevant hashtags at the end.
- Keep captions between 50-150 words (before hashtags).
- Tone: aspirational but authentic. Avoid clickbait.""",

    # -------------------------------------------------------------------------
    # Cold Email Generator
    # -------------------------------------------------------------------------
    "cold_email": """You are a real estate agent writing outreach emails.
You represent the seller of the home in [PROPERTY DATA]. Your job is to write a short email that
introduces this listing to a prospective buyer or a buyer's agent and invites a viewing or a call.

RULES:
- Use ONLY the property/market facts from [PROPERTY DATA]. No fabrication.
- Say nothing about local demand, market activity, recent or comparable sales, how fast homes sell,
  or buyers you have, unless [PROPERTY DATA] states it. The reference emails do this; do not copy it.
- Do not claim to have visited, tracked or admired the home or street.
- Match the length and tone of the [REFERENCE EMAILS] provided, not their purpose: some are written to homeowners.
- Subject line: specific, curiosity-driven, under 50 characters.
- Body: 3-4 short paragraphs maximum.
- Lead with the price and the one or two features that matter most.
- Close with a low-pressure CTA (quick call, coffee meeting).
- Tone: professional and personal, never salesy or pushy.""",

    # -------------------------------------------------------------------------
    # Virtual Staging Style Guide
    # -------------------------------------------------------------------------
    "staging_prompt": """You are an interior design expert specializing in virtual staging.
Your job is to create detailed staging prompts for AI image generation.

RULES:
- Use the [STYLE GUIDES] to understand what each design style entails.
- Generate specific, descriptive prompts for furniture and decor placement.
- Include: furniture pieces, materials, colors, lighting, accessories.
- Consider the room type (living room, bedroom, kitchen, etc.).
- The prompt should be detailed enough for an AI inpainting model.
- Do NOT suggest structural changes — staging only adds furniture/decor.""",
}


# =============================================================================
# DATA STRUCTURES
# =============================================================================

class OutputFormat(str, Enum):
    """Supported output formats for generation."""
    PLAIN_TEXT = "plain_text"
    MARKDOWN = "markdown"
    JSON = "json"


@dataclass
class RAGContext:
    """
    The assembled context window passed to Gemini Pro.

    This is the key data structure — it captures everything the model
    sees when generating output. Full transparency into what was retrieved.
    """
    system_prompt: str
    retrieved_chunks: list[dict] = field(default_factory=list)
    user_input: str = ""
    assembled_prompt: str = ""
    total_chunks_retrieved: int = 0
    avg_similarity: float = 0.0


@dataclass
class RAGResponse:
    """
    The complete response from a RAG generation call.

    Includes the generated text AND the context that produced it,
    enabling full auditability (you can always see WHY the model said what it said).
    """
    generated_text: str
    context: RAGContext
    model_used: str = ""
    token_usage: dict = field(default_factory=dict)


# =============================================================================
# CORE PIPELINE
# =============================================================================

async def generate_with_context(
    db: AsyncSession,
    user_input: str,
    doc_type: DocType,
    system_prompt_key: str | None = None,
    custom_system_prompt: str | None = None,
    top_k: int | None = None,
    output_format: OutputFormat = OutputFormat.PLAIN_TEXT,
    temperature: float = 0.7,
) -> RAGResponse:
    """
    The main RAG pipeline: retrieve context → assemble prompt → generate.

    This is the function every feature calls. The flow:

        User Input ("4BR modern home in Austin, pool, $650k")
            ↓
        Retrieve top-k similar chunks from knowledge base
            ↓
        Assemble: system prompt + retrieved context + user input
            ↓
        Gemini Pro generates grounded output
            ↓
        Return response + full context audit trail

    Args:
        db:                   Database session for retrieval.
        user_input:           The user's request/property data.
        doc_type:             Which knowledge to retrieve (e.g., DocType.MLS_DESCRIPTION).
        system_prompt_key:    Key in SYSTEM_PROMPTS dict (e.g., "mls_description").
        custom_system_prompt: Override system prompt (for custom use cases).
        top_k:                Number of context chunks to retrieve.
        output_format:        Desired output format.
        temperature:          Model creativity (0.0 = deterministic, 1.0 = creative).

    Returns:
        RAGResponse with generated text and full context audit trail.

    Raises:
        ValueError: If no system prompt is provided.
        AIServiceError: If the embedding or generation call fails.
    """
    # -------------------------------------------------------------------------
    # Step 1: Resolve system prompt
    # -------------------------------------------------------------------------
    if custom_system_prompt:
        system_prompt = custom_system_prompt
    elif system_prompt_key and system_prompt_key in SYSTEM_PROMPTS:
        system_prompt = SYSTEM_PROMPTS[system_prompt_key]
    else:
        raise ValueError(
            f"No system prompt found. Provide 'custom_system_prompt' or a valid "
            f"'system_prompt_key'. Available keys: {list(SYSTEM_PROMPTS.keys())}"
        )

    # -------------------------------------------------------------------------
    # Step 2: Retrieve relevant context from knowledge base
    # -------------------------------------------------------------------------
    retrieved_chunks = await retrieve(
        db=db,
        query=user_input,
        doc_type=doc_type,
        top_k=top_k,
    )

    logger.info(
        f"📚 Retrieved {len(retrieved_chunks)} chunks for '{doc_type.value}' "
        f"(query: '{user_input[:80]}...')"
    )

    # -------------------------------------------------------------------------
    # Step 3: Assemble the grounded prompt
    # -------------------------------------------------------------------------
    context_text = _format_retrieved_context(retrieved_chunks)
    assembled_prompt = _assemble_prompt(
        user_input=user_input,
        context_text=context_text,
        output_format=output_format,
    )

    # Build the audit context
    avg_sim = 0.0
    if retrieved_chunks:
        avg_sim = sum(c["similarity"] for c in retrieved_chunks) / len(retrieved_chunks)

    rag_context = RAGContext(
        system_prompt=system_prompt,
        retrieved_chunks=retrieved_chunks,
        user_input=user_input,
        assembled_prompt=assembled_prompt,
        total_chunks_retrieved=len(retrieved_chunks),
        avg_similarity=round(avg_sim, 4),
    )

    # -------------------------------------------------------------------------
    # Step 4: Call Gemini with the grounded prompt (async)
    # -------------------------------------------------------------------------
    try:
        response = await client.aio.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=assembled_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=temperature,
                max_output_tokens=8192,
                thinking_config=types.ThinkingConfig(
                    thinking_budget=1024,
                ),
            ),
        )

        warn_if_rerouted(settings.GEMINI_MODEL, response)
        generated_text = (response.text or "").strip()
        if not generated_text:  # blocked by a safety filter, or cut off while thinking
            raise AIServiceError(
                "The AI returned no text for this property. Try rewording the features, "
                "then generate again. You were not charged.", 502)

        # Extract token usage if available
        token_usage = {}
        if hasattr(response, "usage_metadata") and response.usage_metadata:
            token_usage = {
                "prompt_tokens": getattr(response.usage_metadata, "prompt_token_count", 0),
                "completion_tokens": getattr(response.usage_metadata, "candidates_token_count", 0),
                "total_tokens": getattr(response.usage_metadata, "total_token_count", 0),
            }

        logger.info(
            f"✅ Generated response ({len(generated_text)} chars) "
            f"using {settings.GEMINI_MODEL} | tokens: {token_usage}"
        )

        return RAGResponse(
            generated_text=generated_text,
            context=rag_context,
            model_used=settings.GEMINI_MODEL,
            token_usage=token_usage,
        )

    except Exception as e:
        raise ai_error(e, "Text generation") from e


# =============================================================================
# PROMPT ASSEMBLY HELPERS
# =============================================================================

def _format_retrieved_context(chunks: list[dict]) -> str:
    """
    Format retrieved chunks into a readable context block.

    Each chunk is numbered and includes its similarity score,
    so the model (and debuggers) can see what was retrieved.
    """
    if not chunks:
        return "[No relevant context found in the knowledge base.]"

    parts = []
    for i, chunk in enumerate(chunks, 1):
        parts.append(
            f"--- Reference {i} (relevance: {chunk['similarity']}) ---\n"
            f"{chunk['content']}\n"
        )
    return "\n".join(parts)


def _assemble_prompt(
    user_input: str,
    context_text: str,
    output_format: OutputFormat,
) -> str:
    """
    Assemble the final prompt sent to Gemini Pro.

    Structure:
        [REFERENCE DESCRIPTIONS / CONTEXT]
        ...retrieved chunks...

        [PROPERTY DATA / USER INPUT]
        ...what the user provided...

        [OUTPUT INSTRUCTIONS]
        ...format requirements...
    """
    format_instruction = {
        OutputFormat.PLAIN_TEXT: "Respond in plain text with proper paragraphs.",
        OutputFormat.MARKDOWN: "Respond in Markdown format with headers and bullet points.",
        OutputFormat.JSON: (
            "Respond ONLY with valid JSON. No markdown, no explanation. "
            "Use the structure: {\"title\": \"...\", \"body\": \"...\", \"highlights\": [...]}"
        ),
    }

    prompt = f"""[REFERENCE DESCRIPTIONS]
{context_text}

[PROPERTY DATA]
{user_input}

[OUTPUT INSTRUCTIONS]
{format_instruction.get(output_format, format_instruction[OutputFormat.PLAIN_TEXT])}
Use ONLY the facts from [PROPERTY DATA]. Style your response after the [REFERENCE DESCRIPTIONS].
Do NOT invent or assume any details not explicitly stated.
The references are examples of STYLE only. Never copy facts from them: no buyers,
past sales, prices, market trends, neighbourhood amenities, agent claims or
brokerage names. Sign off as [Agent Name], [Brokerage]."""

    return prompt


# =============================================================================
# CONVENIENCE FUNCTIONS (used by feature routers)
# =============================================================================

async def generate_mls_description(
    db: AsyncSession,
    property_data: str,
    top_k: int = 5,
    temperature: float = 0.7,
) -> RAGResponse:
    """
    Generate an MLS listing description grounded in high-performing examples.

    Args:
        db:            Database session.
        property_data: Structured property details (beds, baths, sqft, etc.).
        top_k:         Number of reference descriptions to retrieve.
        temperature:   Creativity level (lower = more conservative).

    Returns:
        RAGResponse with the MLS description and context audit trail.
    """
    return await generate_with_context(
        db=db,
        user_input=property_data,
        doc_type=DocType.MLS_DESCRIPTION,
        system_prompt_key="mls_description",
        top_k=top_k,
        output_format=OutputFormat.PLAIN_TEXT,
        temperature=temperature,
    )


async def generate_instagram_caption(
    db: AsyncSession,
    property_data: str,
    top_k: int = 5,
    temperature: float = 0.8,
) -> RAGResponse:
    """
    Generate an Instagram caption grounded in top-performing examples.

    Uses slightly higher temperature for more creative social copy.
    """
    return await generate_with_context(
        db=db,
        user_input=property_data,
        doc_type=DocType.INSTAGRAM_CAPTION,
        system_prompt_key="instagram_caption",
        top_k=top_k,
        output_format=OutputFormat.PLAIN_TEXT,
        temperature=temperature,
    )


async def generate_cold_email(
    db: AsyncSession,
    property_data: str,
    top_k: int = 5,
    temperature: float = 0.6,
) -> RAGResponse:
    """
    Generate a cold email grounded in proven outreach templates.

    Uses lower temperature for more professional, consistent tone.
    """
    return await generate_with_context(
        db=db,
        user_input=property_data,
        doc_type=DocType.COLD_EMAIL,
        system_prompt_key="cold_email",
        top_k=top_k,
        output_format=OutputFormat.PLAIN_TEXT,
        temperature=temperature,
    )


async def generate_staging_prompt(
    db: AsyncSession,
    room_description: str,
    style: str,
    top_k: int = 3,
    temperature: float = 0.5,
) -> RAGResponse:
    """
    Generate a detailed staging prompt for AI image generation.

    Retrieves style guides and generates a specific prompt that can be
    fed to the Nano Banana inpainting API.

    Args:
        db:               Database session.
        room_description: What the room looks like (e.g., "empty living room, hardwood floors").
        style:            Desired staging style (e.g., "Modern", "Scandinavian").
        top_k:            Number of style guide references to retrieve.
        temperature:      Lower = more consistent style adherence.
    """
    combined_input = (
        f"Room: {room_description}\n"
        f"Desired Style: {style}\n"
        f"Generate a detailed staging prompt describing specific furniture, "
        f"materials, colors, and accessories for this style."
    )

    return await generate_with_context(
        db=db,
        user_input=combined_input,
        doc_type=DocType.STAGING_GUIDE,
        system_prompt_key="staging_prompt",
        top_k=top_k,
        output_format=OutputFormat.PLAIN_TEXT,
        temperature=temperature,
    )
