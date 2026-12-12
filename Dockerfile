# Talat: the website and the pricing model in one container.
# Stage 1 builds the React app; stage 2 is the Python server that serves it and /api/*.
#
#   docker build -t talat .
#   docker run --rm -p 8000:80 talat        then open http://127.0.0.1:8000

FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build


FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=80 \
    TALAT_DECISIONS_PATH=/tmp/talat/decisions.csv
WORKDIR /app

COPY requirements-serve.txt .
RUN pip install --no-cache-dir -r requirements-serve.txt

COPY src/ src/
COPY models/ models/
COPY reports/ reports/
COPY data/serving/ data/serving/
COPY data/external/ data/external/
COPY --from=web /web/dist web/dist

# The landing map's data file, built from the slim listings file.
RUN python -m src.landing_data \
 && mkdir -p web/dist/landing \
 && mv web/public/landing/city.json web/dist/landing/city.json

EXPOSE 80
CMD ["python", "-m", "src.serve"]
