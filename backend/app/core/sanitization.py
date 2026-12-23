import html
import re
import bleach

ALLOWED_TAGS = [
    "p", "br", "strong", "b", "em", "i", "u", "s", "strike",
    "h1", "h2", "h3", "ul", "ol", "li", "blockquote", "code", "pre",
]


def sanitize_html(raw_html: str) -> str:
    """Sanitize rich-text HTML to prevent XSS while preserving safe formatting."""
    if not raw_html:
        return ""
    without_dangerous = re.sub(
        r"<(script|style)\b[^>]*>.*?</\1>",
        "",
        raw_html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    return bleach.clean(without_dangerous, tags=ALLOWED_TAGS, attributes={}, strip=True)


def html_to_plain_text(raw_html: str) -> str:
    """Extract readable plain text from sanitized HTML."""
    if not raw_html:
        return ""
    text = re.sub(r"</(p|h1|h2|h3|li|blockquote|pre|div)>", "\n", raw_html, flags=re.IGNORECASE)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    lines = [line.strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)


def count_words(text: str) -> int:
    if not text:
        return 0
    return len(re.findall(r"\b\w+(?:['’-]\w+)*\b", text))


def wrap_untrusted_text(label: str, content: str, max_chars: int = 25000) -> str:
    """Delimit user-supplied text to mitigate prompt injection in LLM calls."""
    clipped = (content or "")[:max_chars]
    safe_content = clipped.replace("</user_content>", "&lt;/user_content&gt;")
    return (
        f"<{label}_user_content>\n"
        f"{safe_content}\n"
        f"</{label}_user_content>"
    )
