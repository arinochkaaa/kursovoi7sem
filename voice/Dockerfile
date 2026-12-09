FROM python:3.11-slim

RUN pip install --no-cache-dir 'piper-tts[http]==1.4.2'
RUN mkdir -p /voices && python -m piper.download_voices --data-dir /voices ru_RU-dmitri-medium en_US-ryan-medium

CMD ["python", "-m", "piper.http_server", "--host", "0.0.0.0", "--data-dir", "/voices", "-m", "ru_RU-dmitri-medium"]
