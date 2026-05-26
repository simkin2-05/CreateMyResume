"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { CvMetadata } from "@/lib/types/cv";
import type {
  MatchScoreReport,
  TailoredCvResult,
  VacancyFacts
} from "@/lib/types/job-match";

type JobMatchResponse =
  | {
      status: "mismatch";
      vacancyFacts: VacancyFacts;
      matchScoreReport: MatchScoreReport;
    }
  | {
      status: "success";
      vacancyFacts: VacancyFacts;
      matchScoreReport: MatchScoreReport;
      tailoredCvResult: TailoredCvResult;
    };

type UserFacingError = {
  error: {
    message: string;
  };
};

export default function Home() {
  const [cvMetadata, setCvMetadata] = useState<CvMetadata | null>(null);
  const [selectedCvFile, setSelectedCvFile] = useState<File | null>(null);
  const [jobVacancyUrl, setJobVacancyUrl] = useState("");
  const [jobMatchResponse, setJobMatchResponse] =
    useState<JobMatchResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState("Checking stored CV...");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const canMatchJob = useMemo(
    () => Boolean(cvMetadata) && !isMatching,
    [cvMetadata, isMatching]
  );

  useEffect(() => {
    async function loadStoredCv() {
      try {
        const response = await fetch("/api/cv");
        const data = (await response.json()) as { cv: CvMetadata | null };
        setCvMetadata(data.cv);
        setStatusMessage(
          data.cv
            ? "Stored CV is ready for matching."
            : "Upload a CV to unlock job matching."
        );
      } catch {
        setStatusMessage("Upload a CV to begin.");
      }
    }

    void loadStoredCv();
  }, []);

  async function uploadCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedCvFile) {
      setErrorMessage("Please choose a PDF or DOCX CV file before uploading.");
      return;
    }

    setIsUploading(true);
    setErrorMessage(null);
    setStatusMessage("Uploading and parsing CV...");

    const formData = new FormData();
    formData.append("cv", selectedCvFile);

    try {
      const response = await fetch("/api/cv", {
        method: "POST",
        body: formData
      });
      const data = await parseApiResponse<{ cv: CvMetadata }>(response);
      setCvMetadata(data.cv);
      setJobMatchResponse(null);
      setStatusMessage(
        `Stored ${data.cv.filename} at ${new Date(data.cv.uploadedAt).toLocaleString()}.`
      );
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setStatusMessage("CV upload failed.");
    } finally {
      setIsUploading(false);
    }
  }

  async function submitJobMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setIsMatching(true);
    setErrorMessage(null);
    setJobMatchResponse(null);
    setStatusMessage("Validating URL and retrieving vacancy details...");

    try {
      setStatusMessage("Analysing vacancy requirements against stored CV...");
      const response = await fetch("/api/job-match", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ jobVacancyUrl })
      });
      const data = await parseApiResponse<JobMatchResponse>(response);
      setJobMatchResponse(data);
      setStatusMessage(
        data.status === "success"
          ? "Tailored CV PDF is ready to download."
          : "Mismatch report is ready. No PDF was generated."
      );
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setStatusMessage("Job matching failed.");
    } finally {
      setIsMatching(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="hero" aria-labelledby="page-title">
        <p className="eyebrow">AI-powered CV tailoring</p>
        <h1 id="page-title">Create a job-specific CV PDF from your stored CV</h1>
        <p>
          Upload your authoritative CV, submit a public job vacancy URL, and
          generate a factual, ATS-friendly PDF when the match score is high
          enough.
        </p>
      </section>

      <section className="grid">
        <article className="card" aria-labelledby="cv-heading">
          <h2 id="cv-heading">{cvMetadata ? "Stored CV" : "Upload CV"}</h2>
          {cvMetadata ? (
            <div className="summary-panel">
              <p>
                <strong>{cvMetadata.filename}</strong>
              </p>
              <p>
                Uploaded{" "}
                {new Date(cvMetadata.uploadedAt).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short"
                })}
              </p>
              <p>{Math.round(cvMetadata.fileSizeBytes / 1024)} KB</p>
            </div>
          ) : (
            <p>Job matching is locked until a CV has been uploaded.</p>
          )}

          <form onSubmit={uploadCv} className="stacked-form">
            <label htmlFor="cv-upload">
              {cvMetadata ? "Replace CV" : "Choose CV"}
            </label>
            <input
              id="cv-upload"
              name="cv"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) =>
                setSelectedCvFile(event.target.files?.[0] ?? null)
              }
            />
            <button type="submit" disabled={isUploading}>
              {isUploading ? "Uploading..." : cvMetadata ? "Replace CV" : "Upload CV"}
            </button>
          </form>
        </article>

        <article className="card" aria-labelledby="job-heading">
          <h2 id="job-heading">Job vacancy match</h2>
          <form onSubmit={submitJobMatch} className="stacked-form">
            <label htmlFor="job-url">Public job vacancy URL</label>
            <input
              id="job-url"
              type="url"
              placeholder="https://example.com/jobs/product-manager"
              value={jobVacancyUrl}
              onChange={(event) => setJobVacancyUrl(event.target.value)}
              disabled={!cvMetadata}
              required
            />
            <button type="submit" disabled={!canMatchJob}>
              {isMatching ? "Processing..." : "Analyse and tailor CV"}
            </button>
          </form>
          {!cvMetadata && (
            <p className="helper-text">
              Upload a PDF or DOCX CV first to unlock this action.
            </p>
          )}
        </article>
      </section>

      <section className="status-panel" aria-live="polite">
        <strong>Status:</strong> {statusMessage}
      </section>

      {errorMessage && <section className="error-panel">{errorMessage}</section>}

      {jobMatchResponse && (
        <ResultPanel jobMatchResponse={jobMatchResponse} />
      )}
    </main>
  );
}

function ResultPanel({
  jobMatchResponse
}: {
  jobMatchResponse: JobMatchResponse;
}) {
  const { vacancyFacts, matchScoreReport } = jobMatchResponse;

  return (
    <section className="card result-card" aria-labelledby="result-heading">
      <h2 id="result-heading">
        {jobMatchResponse.status === "success"
          ? "Tailored CV ready"
          : "Mismatch notification"}
      </h2>
      <div className="score-row">
        <span>{matchScoreReport.scorePercentage}% match</span>
        <span>Threshold: {matchScoreReport.thresholdPercentage}%</span>
      </div>
      <h3>{vacancyFacts.jobTitle}</h3>

      {jobMatchResponse.status === "mismatch" ? (
        <MismatchReport matchScoreReport={matchScoreReport} />
      ) : (
        <SuccessReport result={jobMatchResponse.tailoredCvResult} />
      )}
    </section>
  );
}

function MismatchReport({
  matchScoreReport
}: {
  matchScoreReport: MatchScoreReport;
}) {
  return (
    <div className="stacked-content">
      <p>
        Your profile does not meet the key requirements for this role. No PDF
        was generated.
      </p>
      <GapList title="Missing skills" items={matchScoreReport.missingSkills} />
      <GapList
        title="Missing or insufficient qualifications"
        items={matchScoreReport.missingQualifications}
      />
      {matchScoreReport.experienceGap && (
        <p className="warning-text">{matchScoreReport.experienceGap}</p>
      )}
    </div>
  );
}

function SuccessReport({ result }: { result: TailoredCvResult }) {
  return (
    <div className="stacked-content">
      <p>
        The tailored CV passed the tone guard at{" "}
        {result.aiDetectionScorePercentage}% AI-likelihood.
      </p>
      <a className="download-button" href={result.downloadUrl}>
        Download PDF
      </a>
      <details>
        <summary>Preview tailored text</summary>
        <pre>{result.tailoredCvText}</pre>
      </details>
    </div>
  );
}

function GapList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4>{title}</h4>
      {items.length > 0 ? (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>No gaps detected in this category.</p>
      )}
    </div>
  );
}

async function parseApiResponse<T extends object>(response: Response): Promise<T> {
  const data = (await response.json()) as T | UserFacingError;

  if (!response.ok) {
    throw new Error(
      "error" in data ? data.error.message : "Something went wrong."
    );
  }

  return data as T;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
