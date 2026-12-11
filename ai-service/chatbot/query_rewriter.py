
from langchain_core.messages import SystemMessage, HumanMessage


class QueryRewriter:

    def __init__(self, llm):
        self.llm = llm

    def rewrite(self, question, chat_history):

        # No conversation history means no rewriting is needed
        if not chat_history:
            return question

        messages = [
            SystemMessage(
                content="""
                You are a query rewriting assistant for a codebase
                question-answering system.

                Convert the user's latest question into a standalone
                search query using the conversation history.

                Rules:
                1. Resolve references like "this", "that", "it",
                   and "these files".
                2. Preserve the user's original intent.
                3. Include the relevant topic from previous messages.
                4. Do not answer the question.
                5. Do not invent filenames or technical details.
                6. Return only the rewritten question.
                7. If the question is already clear, return it unchanged.
                """
            )
        ]

        # Include recent conversation
        messages.extend(chat_history[-6:])

        messages.append(
            HumanMessage(
                content=f"""
                Rewrite this question as a standalone repository search query:

                {question}
                """
            )
        )

        # LLM method already returns a string
        rewritten_query = self.llm.generate_chat_response(messages)

        return rewritten_query.strip()
