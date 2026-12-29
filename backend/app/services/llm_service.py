"""
LLM service — provides intelligent answers using warranty document context.
Supports Anthropic Claude and OpenAI, with graceful fallback.
"""

import os
from ..config import settings


def get_llm_response(query: str, context: str, product_info: str, agent_analysis: str) -> str:
    """Generate an LLM response using available API keys, or fallback to structured response."""

    system_prompt = (
        "You are WarrantyVault AI — a warranty intelligence assistant. "
        "You help users understand their warranty coverage, prepare claims, and protect their purchases. "
        "Be concise, helpful, and actionable. Use the provided warranty documents and analysis to give accurate answers. "
        "Always cite specific warranty terms when available. Format key info with bullet points."
    )

    user_prompt = f"""Based on the following warranty information, answer the user's question.

PRODUCT INFO:
{product_info}

RELEVANT WARRANTY DOCUMENTS:
{context if context else "No warranty documents found in the database."}

AGENT ANALYSIS:
{agent_analysis}

USER QUESTION: {query}

Provide a clear, actionable answer. If coverage is uncertain, explain why and suggest next steps."""

    # Try Anthropic Claude first
    anthropic_key = os.getenv("ANTHROPIC_API_KEY", "")
    if anthropic_key:
        try:
            from langchain_anthropic import ChatAnthropic
            llm = ChatAnthropic(
                model="claude-sonnet-4-20250514",
                api_key=anthropic_key,
                max_tokens=1024,
            )
            response = llm.invoke([
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ])
            return response.content
        except Exception as e:
            pass

    # Try OpenAI
    openai_key = settings.OPENAI_API_KEY or os.getenv("OPENAI_API_KEY", "")
    if openai_key:
        try:
            from langchain_openai import ChatOpenAI
            llm = ChatOpenAI(
                model="gpt-4o-mini",
                api_key=openai_key,
                max_tokens=1024,
            )
            response = llm.invoke([
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ])
            return response.content
        except Exception:
            pass

    # Fallback: structured response from agent analysis
    return _build_fallback_response(query, agent_analysis)


def _build_fallback_response(query: str, agent_analysis: str) -> str:
    """Build a helpful response without an LLM, using the agent's analysis."""
    return (
        "Based on the analysis of your warranty documents and product information:\n\n"
        f"{agent_analysis}\n\n"
        "Note: For more detailed, natural language responses, configure an API key "
        "(ANTHROPIC_API_KEY or OPENAI_API_KEY) in your environment."
    )


def is_llm_available() -> dict:
    """Check which LLM providers are available."""
    anthropic = bool(os.getenv("ANTHROPIC_API_KEY", ""))
    openai = bool(settings.OPENAI_API_KEY or os.getenv("OPENAI_API_KEY", ""))
    return {
        "available": anthropic or openai,
        "provider": "anthropic" if anthropic else "openai" if openai else "fallback",
        "model": "claude-sonnet-4-20250514" if anthropic else "gpt-4o-mini" if openai else "rule-based",
    }
