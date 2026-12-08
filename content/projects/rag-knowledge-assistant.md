---
title: "An enterprise knowledge assistant with RAG"
date: 2024-08-31
blurb: "Conversational question answering over a thousand internal documents, built end to end."
# draft: true
# code: https://github.com/...
---

A question-answering system over more than a thousand internal documents,
built end to end: ingestion, chunking, embedding, vector similarity search,
and generation from the retrieved passages. Retrieval-augmented generation
rather than fine-tuning, because the document set changes and the answers have
to be traceable to a source.

Most of the work was in retrieval, which is where these systems actually fail.
The pipeline reaches 87–94% top-k retrieval accuracy on the evaluation queries.
Getting there meant measuring retrieval separately from generation and looking
at the failures one by one — a wrong answer from a good passage and a fluent
answer from the wrong passage need completely different fixes, and you cannot
tell them apart from the final output alone.

Generation uses the OpenAI models behind a modular interface, with prompts
written to keep answers grounded in the retrieved text rather than in whatever
the model already believes. The application is served over a FastAPI REST API
and containerised with Docker, so it deploys reproducibly and can be called as
a component by something else.
