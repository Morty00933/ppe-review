FROM python:3.11-slim-bookworm
WORKDIR /app
COPY site/ site/
COPY server.py .
ENV PPE_DOCKER=1
USER 12001
CMD ["python", "-B", "server.py"]
