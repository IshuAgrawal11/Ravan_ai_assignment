FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Create non-root user matching the Next.js container UID/GID (1001:1001)
# so both containers can read/write the shared /app/data SQLite volume cleanly.
RUN groupadd --system --gid 1001 appgroup && \
    useradd --system --uid 1001 --gid 1001 --home-dir /app --no-create-home appuser

# Install Python dependencies first for better layer caching
COPY agentscope_agent/requirements.txt ./agentscope_agent/requirements.txt
RUN pip install -r agentscope_agent/requirements.txt

# Copy AgentScope source and seed catalog
COPY --chown=appuser:appgroup agentscope_agent ./agentscope_agent
COPY --chown=appuser:appgroup data/products.json ./data/products.json
RUN chown -R appuser:appgroup /app/data

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3).read()"]

CMD ["uvicorn", "agentscope_agent.server:app", "--host", "0.0.0.0", "--port", "8000"]
