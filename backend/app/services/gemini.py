"""
GenEstate — Gemini client and error translation

One place that creates the Google AI client (with a timeout, so a hung call
cannot hang a request) and turns SDK errors into messages a realtor can act
on. Raw API errors go to the log, never to the browser.
"""

import logging

import httpx
from google import genai
from google.genai import errors, types

from app.config import get_settings

logger = logging.getLogger("genestate.gemini")
settings = get_settings()


class AIServiceError(RuntimeError):
    """A failed AI call, with the HTTP status and message to return."""

    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.status_code = status_code


client = genai.Client(
    api_key=settings.GOOGLE_API_KEY,
    http_options=types.HttpOptions(
        timeout=settings.GEMINI_TIMEOUT_SECONDS * 1000,
        # One retry when Google is briefly overloaded. Not on 429: retrying a
        # used-up quota only wastes calls.
        retry_options=types.HttpRetryOptions(attempts=2, http_status_codes=[500, 502, 503, 504]),
    ),
)


def ai_error(e: Exception, action: str) -> AIServiceError:
    """Log the real cause and return a safe error for the user."""
    if isinstance(e, AIServiceError):
        return e
    logger.error(f"{action} failed: {type(e).__name__}: {e}")

    if isinstance(e, errors.APIError):
        if e.code == 429:
            return AIServiceError(
                "The AI service has reached its usage limit. Wait a minute and try again; "
                "if it keeps happening, the daily quota is used up. You were not charged.", 429)
        if e.code in (401, 403) or "api key" in str(e).lower():
            return AIServiceError(
                "The AI service is not set up correctly on the server (check GOOGLE_API_KEY). "
                "You were not charged.")
        if e.code == 404:
            return AIServiceError(
                "The AI model set on the server is not available (check GEMINI_MODEL and IMAGE_MODEL). "
                "You were not charged.")
    if isinstance(e, (httpx.TimeoutException, TimeoutError)):
        return AIServiceError(
            "The AI service took too long to answer. Please try again. You were not charged.", 504)
    return AIServiceError(
        "The AI service is unavailable right now. Please try again shortly. You were not charged.")
