FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && \
    pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision && \
    pip install -r requirements.txt && \
    pip uninstall -y opencv-python opencv-contrib-python opencv-python-headless || true && \
    rm -rf /usr/local/lib/python3.11/site-packages/cv2* && \
    pip install --no-cache-dir "opencv-python-headless>=4.10,<5.0" && \
    python -c "import cv2; assert hasattr(cv2, 'CascadeClassifier'), f'Broken cv2: {cv2.__file__}'"

COPY app ./app
COPY run.py .

EXPOSE 8000

CMD ["python", "run.py"]

