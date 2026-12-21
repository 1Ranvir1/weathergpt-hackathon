FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py intelligence.py public_guard.py forecast_fallback.py membership.py met_data.py reports.py state.py ./
COPY static ./static
RUN useradd --create-home weather && mkdir /app/.local && chown -R weather:weather /app
USER weather
ENV HOST=0.0.0.0 PORT=8000 PUBLIC_MODE=1 PUBLIC_AI_DAILY_LIMIT=100 PYTHONUNBUFFERED=1
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import os,urllib.request;urllib.request.urlopen('http://127.0.0.1:'+os.environ.get('PORT','8000')+'/api/health',timeout=4)"
CMD ["python", "app.py"]
