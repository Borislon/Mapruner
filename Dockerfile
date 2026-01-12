FROM python:3.12-slim

WORKDIR /app
COPY . .

# Railway provides $PORT at runtime; default to 8000 for local runs.
ENV PORT=8000

CMD ["sh", "-c", "python -m http.server ${PORT} --bind 0.0.0.0"]

