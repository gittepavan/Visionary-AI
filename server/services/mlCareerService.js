import axios from "axios";

const getMlServiceUrl = () => {
    return (process.env.ML_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
};

const getAxiosConfig = (baseUrl, timeout) => {
    const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(baseUrl);
    return {
        timeout,
        ...(isLocal ? { proxy: false } : {})
    };
};

export const predictCareerFromText = async (resumeText, topK = 3) => {
    if (!resumeText || typeof resumeText !== "string" || !resumeText.trim()) {
        throw new Error("Resume text is required for ML career prediction.");
    }

    const baseUrl = getMlServiceUrl();
    try {
        const { data } = await axios.post(
            `${baseUrl}/predict-career`,
            {
                resume_text: resumeText.trim().slice(0, 50000),
                top_k: topK
            },
            getAxiosConfig(baseUrl, 15000)
        );
        return data;
    } catch (err) {
        const detail = err?.response?.data?.detail;
        if (detail) {
            throw new Error(`ML Career Service validation error: ${detail}`);
        }
        throw new Error(
            `Python ML Career Prediction service is unavailable at ${baseUrl}. Ensure the FastAPI service is running.`
        );
    }
};

export const getCareerModelMetrics = async () => {
    const baseUrl = getMlServiceUrl();
    try {
        const { data } = await axios.get(`${baseUrl}/model-metrics`, getAxiosConfig(baseUrl, 10000));
        return data;
    } catch (err) {
        throw new Error(
            `Unable to fetch ML model evaluation metrics from ${baseUrl}: ${err.message}`
        );
    }
};

export const getCareerMlHealth = async () => {
    const baseUrl = getMlServiceUrl();
    const { data } = await axios.get(`${baseUrl}/health`, getAxiosConfig(baseUrl, 5000));
    return data;
};
