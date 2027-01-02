import { useState } from "react";
import { useAction } from "../../hooks/useAction";
import { useData } from "../../hooks/useData";
import { api } from "../../services/api";
import { Loading, time } from "../../components/Common";

type Student = {
  name: string;
  email: string;
  enrollmentNumber: string;
  graduationYear: number;
  department: string;
  status: string;
};
type RecordRow = Student & {
  _id: string;
  userId?: string;
  updatedAt: string;
  eligible: boolean;
};
type Preview = {
  token: string;
  rows: { line: number; error?: string; values?: Student; previous?: Student; action?: string }[];
};
type Event = { _id: string; actor: string; createdAt: string; results: string[]; action: string };
const path = "staff/records";
const statuses = ["active", "inactive", "graduated"];
const options = statuses.map((s) => <option key={s}>{s}</option>);

function describe(student: Student) {
  return [
    student.enrollmentNumber,
    student.name,
    student.email,
    student.department,
    student.graduationYear,
    student.status,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Import({ refresh }: { refresh: () => void }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<Preview>();
  const [result, setResult] = useState("");
  const action = useAction();
  function submit() {
    if (!file) return;
    const body = new FormData();
    body.set("file", file);
    void action.run(async () => {
      setResult("");
      if (!preview) {
        setPreview(await api<Preview>(path + "/preview", "POST", body));
        return;
      }
      body.set("token", preview.token);
      setPreview(undefined);
      const counts = await api<{ added: number; updated: number; unchanged: number }>(
        path + "/import",
        "POST",
        body,
      );
      setResult(
        counts.added +
          " added · " +
          counts.updated +
          " updated · " +
          counts.unchanged +
          " unchanged",
      );
      refresh();
    });
  }
  const invalid = preview?.rows.filter((r) => r.error).length;
  return (
    <div className="stack">
      <a href="/student-records.csv" download>
        Download sample CSV
      </a>
      <small>
        Up to 1,000 rows and 512 KB. Keep enrollment numbers as text to preserve leading zeros.
        Updates require the same email and enrollment number. Omit the status column to keep
        existing memberships.
      </small>
      <input
        type="file"
        accept=".csv"
        aria-label="Student CSV"
        disabled={action.busy}
        onChange={(e) => {
          setFile(e.target.files?.[0]);
          setPreview(undefined);
          setResult("");
        }}
      />
      {preview && (
        <>
          <strong>
            {preview.rows.length} rows · {invalid} errors
          </strong>
          <div className="record-preview stack">
            {preview.rows.map((r) => (
              <div key={r.line}>
                <strong>
                  Row {r.line} · {r.error || r.action}
                </strong>
                {r.previous && r.action === "Update" && <p>Before · {describe(r.previous)}</p>}
                {r.values && <p>{describe(r.values)}</p>}
              </div>
            ))}
          </div>
          {!!invalid && <p>Fix the flagged rows and select the corrected file.</p>}
        </>
      )}
      {action.error && <p role="alert">{action.error}</p>}
      {result && <p role="status">{result}</p>}
      <button disabled={!file || action.busy || !!invalid} onClick={submit}>
        {action.busy ? "Working…" : preview ? "Confirm import" : "Preview CSV"}
      </button>
    </div>
  );
}

function Editor({ row, done }: { row?: RecordRow; done: () => void }) {
  const action = useAction();
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        void action.run(async () => {
          await api(row ? path + "/" + row._id : path, row ? "PUT" : "POST", {
            ...fields,
            updatedAt: row?.updatedAt,
          });
          done();
        });
      }}
    >
      {row?.userId && <small>Linked account {row.userId}. Email and enrollment are locked.</small>}
      <div className="record-fields">
        <label>
          Enrollment number
          <input
            name="enrollmentNumber"
            required
            readOnly={!!row?.userId}
            defaultValue={row?.enrollmentNumber}
            maxLength={50}
          />
        </label>
        <label>
          Registered email
          <input
            type="email"
            name="email"
            required
            readOnly={!!row?.userId}
            defaultValue={row?.email}
            maxLength={254}
          />
        </label>
        <label>
          Student name
          <input name="name" required defaultValue={row?.name} maxLength={100} />
        </label>
        <label>
          Department (optional)
          <input name="department" defaultValue={row?.department} maxLength={100} />
        </label>
        <label>
          Graduation year
          <input
            name="graduationYear"
            type="number"
            required
            min={1900}
            max={2199}
            defaultValue={row?.graduationYear}
          />
        </label>
        <label>
          Membership
          <select name="status" defaultValue={row?.status || "active"}>
            {options}
          </select>
        </label>
      </div>
      {action.error && <p role="alert">{action.error}</p>}
      <button disabled={action.busy}>
        {action.busy ? "Saving…" : row ? "Save changes" : "Add student"}
      </button>
    </form>
  );
}

function History() {
  const [before, setBefore] = useState("");
  const history = useData<Event[]>(path + "/events?before=" + before);
  if (!history.data) return <Loading error={history.error} retry={history.refresh} />;
  return (
    <div className="stack">
      {history.data.map((e) => (
        <details className="line" key={e._id}>
          <summary>
            {time(e.createdAt)} · {e.action} · {e.results.length} records
          </summary>
          <small>Administrator {e.actor}</small>
          <div className="record-preview">
            {e.results.map((r, i) => (
              <p key={i}>{r}</p>
            ))}
          </div>
        </details>
      ))}
      {!history.data.length && <p>No more activity.</p>}
      {history.data.length === 20 && (
        <button onClick={() => setBefore(history.data![19]._id)}>Older activity</button>
      )}
      {before && <button onClick={() => setBefore("")}>Latest activity</button>}
    </div>
  );
}

export function StudentRecords() {
  const [filters, setFilters] = useState({ q: "", status: "", registered: "" });
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const query = new URLSearchParams({ ...filters, page: String(page) });
  const records = useData<{ rows: RecordRow[]; more: boolean }>(path + "?" + query);
  function refresh() {
    records.refresh();
    setVersion((v) => v + 1);
  }
  function done() {
    refresh();
    setMessage("Student record saved.");
  }
  function filter(key: string, value: string) {
    setFilters({ ...filters, [key]: value });
    setPage(1);
    setMessage("");
  }
  return (
    <div className="stack records">
      <div className="record-tools">
        <details className="panel">
          <summary>Import CSV</summary>
          <Import refresh={refresh} />
        </details>
        <details className="panel" key={"add" + version}>
          <summary>Add student</summary>
          <Editor done={done} />
        </details>
        <details className="panel">
          <summary>Import history and edits</summary>
          <History key={version} />
        </details>
      </div>
      <div className="record-fields">
        <input
          type="search"
          aria-label="Search records"
          placeholder="Name, email or enrollment"
          maxLength={100}
          value={filters.q}
          onChange={(e) => filter("q", e.target.value)}
        />
        <select aria-label="Membership" onChange={(e) => filter("status", e.target.value)}>
          <option value="">All memberships</option>
          {options}
        </select>
        <select aria-label="Registration" onChange={(e) => filter("registered", e.target.value)}>
          <option value="">All registrations</option>
          <option value="yes">Registered</option>
          <option value="no">Unregistered</option>
        </select>
      </div>
      {message && <p role="status">{message}</p>}
      {records.data && records.error && <p role="alert">{records.error}</p>}
      {!records.data ? (
        <Loading error={records.error} retry={records.refresh} />
      ) : (
        <>
          {!records.data.rows.length && <p>No matching student records.</p>}
          {records.data.rows.map((row) => (
            <details className="line" key={row._id + row.updatedAt}>
              <summary>
                <span className="record-summary">
                  <strong>{row.name}</strong>
                  <span>{row.enrollmentNumber}</span>
                  <span>
                    {row.status}
                    {row.status === "active" && !row.eligible && " (expired)"}
                  </span>
                  <span>{row.userId ? "Registered" : "Unregistered"}</span>
                </span>
              </summary>
              <Editor row={row} done={done} />
            </details>
          ))}
          <div className="row between">
            <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>Page {page}</span>
            <button
              className="secondary"
              disabled={!records.data.more}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
