"""
GenEstate - Virtual Staging Service

Vision-First staging pipeline:
  1. DETECT  — Send image to Gemini Vision → auto-detect room type
  2. PROMPT  — Build strict staging prompt (forbids structural changes)
  3. GENERATE — Send image + prompt to gemini-2.5-flash-image → staged result
  4. UPLOAD  — Save result to Supabase Storage

No manual room type selection — the AI figures it out.
"""

import base64
import logging
from datetime import datetime, timezone
from io import BytesIO
from uuid import UUID

from google import genai
from google.genai import types
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.staging import StagingJob, StagingStatus
from app.services.storage import upload_bytes

logger = logging.getLogger("genestate.staging")
settings = get_settings()

# Gemini client (reuse the same API key)
client = genai.Client(api_key=settings.GOOGLE_API_KEY)

# The image-capable model (per Gemini API docs)
IMAGE_MODEL = "gemini-3-pro-image-preview"

# The vision model for room detection (regular Gemini works for vision)
VISION_MODEL = settings.GEMINI_MODEL  # gemini-2.5-flash — supports vision


# =============================================================================
# STYLE DESCRIPTIONS  (used in prompt construction)
# =============================================================================

STYLE_DESCRIPTIONS: dict[str, str] = {
    "modern": (
        "clean lines, neutral tones with bold accent colors, "
        "sleek furniture with metal and glass materials, "
        "geometric shapes, open and airy feel, recessed lighting"
    ),
    "minimalist": (
        "sparse but intentional furniture placement, monochromatic palette, "
        "natural materials like wood and linen, lots of negative space, "
        "no clutter, Zen-like calm atmosphere"
    ),
    "industrial": (
        "exposed brick and metal elements, dark leather furniture, "
        "Edison bulb lighting, raw wood surfaces, urban loft aesthetic, "
        "concrete and steel accents"
    ),
    "scandinavian": (
        "light wood furniture, white and pastel color palette, "
        "cozy textiles like sheepskin and knitted throws, "
        "functional design, natural light emphasis, hygge atmosphere"
    ),
    "mid_century": (
        "iconic mid-century modern furniture with tapered legs, "
        "warm wood tones, mustard and teal accent colors, "
        "organic shapes, retro-inspired patterns, statement lighting"
    ),
    "farmhouse": (
        "shiplap-inspired textures, rustic wood furniture, "
        "white and cream base with natural accents, "
        "vintage accessories, cozy farmhouse sink style, woven baskets"
    ),
    "coastal": (
        "light blue and sandy neutral palette, wicker and rattan furniture, "
        "nautical accents, natural jute rugs, breezy open feel, "
        "shell and driftwood decorations"
    ),
    "luxury": (
        "high-end designer furniture, rich jewel tones, "
        "marble and gold accents, plush velvet upholstery, "
        "statement chandelier, art gallery aesthetic, premium finishes"
    ),
    "contemporary": (
        "current design trends, mixed materials, bold art pieces, "
        "comfortable yet stylish furniture, layered textures, "
        "sophisticated color combinations, ambient lighting"
    ),
    "traditional": (
        "classic furniture silhouettes with carved details, "
        "rich wood finishes, symmetrical arrangements, "
        "ornate patterns, warm color palette, elegant drapery"
    ),
}


# =============================================================================
# STEP 1: DETECT ROOM TYPE
# =============================================================================

async def detect_room_type(image_bytes: bytes) -> str:
    """
    Send the image to Gemini Vision and detect the room type.

    Returns a short label like "Living Room", "Bedroom", "Kitchen", etc.
    """
    logger.info("🔍 Step 1: Detecting room type via Gemini Vision...")

    detection_prompt = (
        "What type of room is shown in this photograph? "
        "Respond with ONLY the room type as a short label, nothing else. "
        "Examples of valid responses: Living Room, Bedroom, Kitchen, "
        "Dining Room, Bathroom, Home Office, Nursery, Entryway, "
        "Laundry Room, Studio, Open Plan, Hallway. "
        "If this is clearly not an interior room photo, respond: Unknown"
    )

    # Build the image part
    image_part = types.Part.from_bytes(
        data=image_bytes,
        mime_type="image/jpeg",
    )

    response = await client.aio.models.generate_content(
        model=VISION_MODEL,
        contents=[detection_prompt, image_part],
        config=types.GenerateContentConfig(
            temperature=0.1,  # deterministic
            max_output_tokens=100,
            thinking_config=types.ThinkingConfig(
                thinking_budget=0,  # No thinking needed for simple classification
            ),
        ),
    )

    # Extract text from parts, skipping any thinking parts
    raw_text = ""
    if response.candidates and response.candidates[0].content:
        for part in response.candidates[0].content.parts:
            if part.text:
                raw_text += part.text

    detected = raw_text.strip().strip('"').strip("'").strip(".")
    logger.info(f"🏠 Raw detection response: '{raw_text}' → Parsed: '{detected}'")

    # Fallback: if empty or very long (model hallucinated), default to "Room"
    if not detected or len(detected) > 50:
        detected = "Room"
        logger.warning(f"⚠️ Detection unclear, defaulting to '{detected}'")

    return detected


# =============================================================================
# STEP 2: BUILD STRICT STAGING PROMPT
# =============================================================================

def build_staging_prompt(room_type: str, style: str) -> str:
    """
    Construct a strict, hallucination-resistant staging prompt.

    The prompt explicitly forbids structural modifications and
    enforces photorealistic furniture placement that respects
    the room's existing geometry.
    """
    style_desc = STYLE_DESCRIPTIONS.get(style, STYLE_DESCRIPTIONS["modern"])

    prompt = (
        f"VIRTUAL STAGING TASK — STRICT RULES\n"
        f"\n"
        f"You are a professional virtual staging artist. Your task is to "
        f"add furniture and decor to this empty {room_type}.\n"
        f"\n"
        f"DESIGN STYLE: {style.replace('_', ' ').title()}\n"
        f"Style details: {style_desc}\n"
        f"\n"
        f"ABSOLUTE REQUIREMENTS:\n"
        f"1. ADD furniture, rugs, art, lamps, and decor appropriate for a {room_type}\n"
        f"2. MATCH the room's existing lighting direction and color temperature exactly\n"
        f"3. RESPECT the room's perspective, scale, and vanishing points\n"
        f"4. PLACE furniture realistically on the floor — no floating objects\n"
        f"5. MAINTAIN photorealistic quality — the result must look like a real photo\n"
        f"\n"
        f"ABSOLUTE PROHIBITIONS — VIOLATING THESE IS A FAILURE:\n"
        f"- DO NOT modify, move, remove, or alter any walls\n"
        f"- DO NOT modify, move, remove, or alter any windows\n"
        f"- DO NOT modify, move, remove, or alter any doors\n"
        f"- DO NOT modify, move, remove, or alter any built-in fixtures\n"
        f"- DO NOT change the floor material or color\n"
        f"- DO NOT change the ceiling or ceiling fixtures\n"
        f"- DO NOT change the wall color or texture\n"
        f"- DO NOT add or remove architectural elements\n"
        f"- DO NOT change the room's dimensions or layout\n"
        f"- DO NOT add people or animals\n"
        f"\n"
        f"The ONLY changes allowed are ADDING appropriate furniture and decorative items "
        f"that a real staging company would place in this {room_type}. "
        f"Every structural element (walls, windows, doors, floors, ceilings) "
        f"must remain PIXEL-IDENTICAL to the original photo."
    )

    return prompt


# =============================================================================
# STEP 3: GENERATE STAGED IMAGE
# =============================================================================

async def generate_staged_image(image_bytes: bytes, prompt: str) -> bytes:
    """
    Send the original image + staging prompt to the image generation model.

    Returns the staged image as bytes.
    """
    logger.info("🎨 Step 3: Generating staged image...")

    # Build the image part
    image_part = types.Part.from_bytes(
        data=image_bytes,
        mime_type="image/jpeg",
    )

    response = await client.aio.models.generate_content(
        model=IMAGE_MODEL,
        contents=[prompt, image_part],
        config=types.GenerateContentConfig(
            response_modalities=["Image"],
        ),
    )

    # Extract the generated image from the response
    for part in response.candidates[0].content.parts:
        if part.inline_data is not None:
            logger.info(
                f"✅ Staged image generated "
                f"({len(part.inline_data.data)} bytes)"
            )
            return part.inline_data.data

    raise RuntimeError("Image generation returned no image data")


# =============================================================================
# FULL PIPELINE: process_staging_job
# =============================================================================

async def process_staging_job(
    job_id: UUID,
    file_bytes: bytes,
    style: str,
    db: AsyncSession,
) -> StagingJob:
    """
    Run the complete Vision-First staging pipeline for a job.

    Steps:
      1. Upload original image to storage
      2. Detect room type via Gemini Vision
      3. Build strict staging prompt
      4. Generate staged image via Gemini Image
      5. Upload result to storage
      6. Update DB record

    Args:
        job_id:     UUID of the StagingJob to process.
        file_bytes: Raw image bytes from the upload.
        style:      Design style key (e.g., "modern", "luxury").
        db:         Active database session.

    Returns:
        Updated StagingJob with all fields populated.
    """
    # Fetch the job record
    result = await db.execute(
        select(StagingJob).where(StagingJob.id == job_id)
    )
    job = result.scalar_one()

    try:
        # ------------------------------------------------------------------
        # Step 1: Upload original image
        # ------------------------------------------------------------------
        job.status = StagingStatus.DETECTING.value
        db.add(job)
        await db.flush()

        input_path = f"staging/input/{job_id}.jpg"
        original_url = await upload_bytes(
            file_bytes=file_bytes,
            destination_path=input_path,
            content_type="image/jpeg",
        )
        job.original_image_url = original_url
        logger.info(f"📤 Original uploaded: {input_path}")

        # ------------------------------------------------------------------
        # Step 2: Detect room type
        # ------------------------------------------------------------------
        detected_room = await detect_room_type(file_bytes)
        job.detected_room_type = detected_room

        if detected_room.lower() == "unknown":
            raise ValueError(
                "Could not identify this as a room. "
                "Please upload a clear photo of an interior room."
            )

        # ------------------------------------------------------------------
        # Step 3: Build strict prompt
        # ------------------------------------------------------------------
        prompt = build_staging_prompt(detected_room, style)
        job.prompt = prompt
        job.status = StagingStatus.GENERATING.value
        db.add(job)
        await db.flush()

        # ------------------------------------------------------------------
        # Step 4: Generate staged image
        # ------------------------------------------------------------------
        staged_bytes = await generate_staged_image(file_bytes, prompt)

        # ------------------------------------------------------------------
        # Step 5: Upload result to storage
        # ------------------------------------------------------------------
        output_path = f"staging/output/{job_id}.jpg"
        generated_url = await upload_bytes(
            file_bytes=staged_bytes,
            destination_path=output_path,
            content_type="image/jpeg",
        )
        logger.info(f"📤 Staged image uploaded: {output_path}")

        # ------------------------------------------------------------------
        # Step 6: Update DB — SUCCESS
        # ------------------------------------------------------------------
        job.generated_image_url = generated_url
        job.status = StagingStatus.COMPLETED.value
        job.completed_at = datetime.now(timezone.utc)
        db.add(job)
        await db.flush()

        logger.info(
            f"✅ Staging job {job_id} completed | "
            f"room={detected_room} | style={style}"
        )
        return job

    except Exception as e:
        # ------------------------------------------------------------------
        # FAILURE — record error and re-raise
        # ------------------------------------------------------------------
        logger.error(f"❌ Staging job {job_id} failed: {e}")
        job.status = StagingStatus.FAILED.value
        job.error_message = str(e)
        db.add(job)
        await db.flush()
        raise
