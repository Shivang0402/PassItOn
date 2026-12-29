export type College = { _id: string; name: string };

export function EnrollmentFields({ colleges, busy }: { colleges: College[]; busy: boolean }) {
  const year = new Date().getFullYear();
  return (
    <>
      <p className="note">
        Email verified. Bring your college ID to the administrator for verification. Choose carefully.
        Your college determines which listings you see and cannot be changed here.
      </p>
      <label>
        Full name
        <input name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label>
        College
        <input name="college" list="campuses" required placeholder="Search by college name" />
      </label>
      <datalist id="campuses">
        {colleges.map((c) => (
          <option key={c._id} value={c.name} />
        ))}
      </datalist>
      {!busy && !colleges.length && (
        <p>No colleges available. Ask the marketplace administrator to add your campus.</p>
      )}
      <label>
        Enrollment number (private)
        <input name="enrollmentNumber" required maxLength={50} />
      </label>
      <label>
        Course
        <input name="course" required maxLength={100} />
      </label>
      <label>
        Graduation year
        <input name="graduationYear" type="number" required min={year - 1} max={year + 10} />
      </label>
    </>
  );
}
