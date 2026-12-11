
import os
from pathlib import Path
from dotenv import load_dotenv
from langchain_groq import ChatGroq


# Load environment variables from .env
env_file = Path(__file__).resolve().parent.parent / ".env"
if env_file.exists():
    load_dotenv(dotenv_path=env_file)
else:
    load_dotenv()


class LLM:

    def __init__(self):

        # Check whether API key exists
        api_key = os.getenv("GROQ_API_KEY")

        if not api_key:
            raise ValueError(
                "GROQ_API_KEY not found. Check your .env file."
            )

        # Initialize Groq model
        self.model = ChatGroq(
            model="openai/gpt-oss-20b",
            temperature=0,
            max_tokens=4096
        )

        print("Groq LLM initialized successfully!")

    def generate_response(self, prompt):

        response = self.model.invoke(prompt)

        content = response.content

        if isinstance(content, list):
            content = "".join([c.get("text", "") if isinstance(c, dict) else str(c) for c in content])

        if not content and hasattr(response, "additional_kwargs") and response.additional_kwargs:
            content = response.additional_kwargs.get("reasoning_content") or response.additional_kwargs.get("text") or ""

        if not content:
            raise RuntimeError(
                "Groq returned an empty response."
            )

        return content

    # Generate response using conversation history
    def generate_chat_response(self, messages):

        response = self.model.invoke(messages)

        # Extract response content
        content = response.content

        # Debug information
        print("\n========== LLM DEBUG ==========")
        print("Response type:", type(response))
        print("Content type:", type(content))
        print("Content:", repr(content))
        print("Response metadata:", response.response_metadata)
        print("Additional kwargs:", response.additional_kwargs)
        print("===============================")

        # Handle empty responses
        if not content:
            raise RuntimeError(
                "Groq returned an empty response. "
                "Check the LLM debug information above."
            )

        # Handle list-based content responses
        if isinstance(content, list):

            text_parts = []

            for item in content:

                if isinstance(item, dict) and item.get("type") == "text":
                    text_parts.append(item.get("text", ""))

            content = "\n".join(text_parts)

        if not isinstance(content, str):
            raise TypeError(
                f"Unexpected LLM response type: {type(content)}"
            )

        content = content.strip()

        if not content:
            raise RuntimeError(
                "Groq returned empty text after response extraction."
            )

        return content


# Test the LLM independently
if __name__ == "__main__":

    llm = LLM()

    response = llm.generate_response(
        "Explain what Retrieval-Augmented Generation (RAG) is in simple terms."
    )

    print("\n========== LLM RESPONSE ==========")
    print(response)
