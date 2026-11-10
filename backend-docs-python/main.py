from fastapi import FastAPI

app = FastAPI(title="MedicalField Docs API")

@app.get("/health")
def health_check():
    return {"service": "api-docs-python", "status": "online"}