/*
  Career openings: shown on the website's Careers page, managed in Admin > Careers.

  Public
    GET    /api/careers                 published jobs grouped by category, plus stats/perks
    GET    /api/careers/:slug           one published job
  Admin
    GET    /api/admin/careers           every job (any status), with application counts
    POST   /api/admin/careers           create
    PATCH  /api/admin/careers/:id       edit (any subset of fields)
    POST   /api/admin/careers/:id/duplicate
    DELETE /api/admin/careers/:id       (DELETE /api/admin/careers with { id } still works)
*/

const STATUSES = ["published", "draft", "closed"];

// field → max length
const TEXT_FIELDS = {
  title: 200,
  category: 100,
  location: 100,
  type: 50,
  experience: 60,
  salary: 60,
  summary: 300,
  description: 8000,
  slug: 120,
};

class InputError extends Error {}

const oneLine = (value) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

// Keep line breaks (the Careers page turns them into paragraphs and lists).
const multiLine = (value) =>
  typeof value === "string"
    ? value
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((line) => line.replace(/[ \t]+$/, ""))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";

const slugify = (text) =>
  String(text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100) || "job";

module.exports = function registerCareerRoutes(
  app,
  { db, authMiddleware, careerStats = [], careerPerks = [] },
) {
  const toJob = (row, counts = {}) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    location: row.location,
    type: row.type,
    experience: row.experience || "",
    salary: row.salary || "",
    summary: row.summary || "",
    description: row.description || "",
    status: row.status,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    applications: counts[String(row.title).toLowerCase()] || 0,
  });

  const findJob = async (id) => {
    const [rows] = await db.query("SELECT * FROM career_jobs WHERE id = ?", [
      id,
    ]);
    return rows[0];
  };

  const uniqueSlug = async (wanted, exceptId = 0) => {
    const base = slugify(wanted);
    for (let n = 1; n < 500; n++) {
      const candidate = n === 1 ? base : `${base}-${n}`;
      const [rows] = await db.query(
        "SELECT id FROM career_jobs WHERE slug = ? AND id <> ?",
        [candidate, exceptId],
      );
      if (rows.length === 0) return candidate;
    }
    return `${base}-${Date.now()}`;
  };

  // Turn a request body into clean column values. Only fields present are
  // returned, so PATCH can change one thing (e.g. just the status).
  const readFields = (body, { requireAll }) => {
    const out = {};
    const has = (key) => body[key] !== undefined && body[key] !== null;

    for (const [key, max] of Object.entries(TEXT_FIELDS)) {
      if (!has(key)) continue;
      if (typeof body[key] !== "string") {
        throw new InputError(`${key} must be text.`);
      }
      const value =
        key === "description" ? multiLine(body[key]) : oneLine(body[key]);
      if (value.length > max) {
        const label = key === "title" ? "Job title" : key[0].toUpperCase() + key.slice(1);
        throw new InputError(`${label} must be ${max} characters or fewer.`);
      }
      out[key] = value;
    }
    if (has("status")) {
      if (!STATUSES.includes(body.status)) {
        throw new InputError("Status must be published, draft or closed.");
      }
      out.status = body.status;
    }
    if (has("position") && body.position !== "") {
      const position = Number(body.position);
      if (!Number.isInteger(position) || position < 0 || position > 9999) {
        throw new InputError("Display order must be a whole number from 0 to 9999.");
      }
      out.position = position;
    }

    for (const key of ["title", "category", "location", "type"]) {
      if ((requireAll || key in out) && !out[key]) {
        const label = key === "title" ? "Job title" : key[0].toUpperCase() + key.slice(1);
        throw new InputError(`${label} is required.`);
      }
    }
    return out;
  };

  // "design" or "Design " joins an existing "Design" category. The job being
  // edited doesn't count, so a job alone in its category can fix its capitals.
  const matchCategory = async (category, exceptId = 0) => {
    const [rows] = await db.query(
      "SELECT category FROM career_jobs WHERE LOWER(TRIM(category)) = LOWER(?) AND id <> ? LIMIT 1",
      [category, exceptId],
    );
    return rows.length ? rows[0].category : category;
  };

  const assertNotDuplicate = async (category, title, exceptId = 0) => {
    const [rows] = await db.query(
      "SELECT id FROM career_jobs WHERE category = ? AND title = ? AND id <> ?",
      [category, title, exceptId],
    );
    if (rows.length) {
      const err = new InputError(
        `“${title}” already exists in ${category}. Edit that job instead, or change the title.`,
      );
      err.status = 409;
      throw err;
    }
  };

  const applicationCounts = async () => {
    try {
      const [rows] = await db.query(
        "SELECT LOWER(position) AS position, COUNT(*) AS count FROM applications GROUP BY LOWER(position)",
      );
      return Object.fromEntries(rows.map((r) => [r.position, Number(r.count)]));
    } catch {
      return {};
    }
  };

  const fail = (res, err, message) => {
    if (err instanceof InputError) {
      return res.status(err.status || 400).json({ error: err.message });
    }
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "A job with that title or web address already exists." });
    }
    console.error(`${message}:`, err);
    return res.status(500).json({ error: message });
  };

  /* ── Public ── */

  async function publishedCategories() {
    const [rows] = await db.query(
      "SELECT * FROM career_jobs WHERE status = 'published' ORDER BY category ASC, position ASC, created_at ASC",
    );
    const categories = [];
    for (const row of rows) {
      let category = categories.find((c) => c.title === row.category);
      if (!category) {
        category = { title: row.category, roles: [] };
        categories.push(category);
      }
      const { status, position, applications, ...job } = toJob(row);
      category.roles.push(job);
    }
    return categories.map((c) => ({ ...c, count: c.roles.length }));
  }

  app.get("/api/careers", async (req, res) => {
    try {
      res.json({
        categories: await publishedCategories(),
        stats: careerStats,
        perks: careerPerks,
      });
    } catch (err) {
      fail(res, err, "Failed to load career jobs");
    }
  });

  app.get("/api/careers/:slug", async (req, res) => {
    try {
      const [rows] = await db.query(
        "SELECT * FROM career_jobs WHERE slug = ? AND status = 'published' LIMIT 1",
        [req.params.slug],
      );
      if (!rows.length) return res.status(404).json({ error: "Job not found" });
      const { status, position, applications, ...job } = toJob(rows[0]);
      res.json(job);
    } catch (err) {
      fail(res, err, "Failed to load job");
    }
  });

  /* ── Admin ── */

  app.get("/api/admin/careers", authMiddleware, async (req, res) => {
    try {
      const [rows] = await db.query(
        "SELECT * FROM career_jobs ORDER BY category ASC, position ASC, created_at ASC",
      );
      const counts = await applicationCounts();
      res.json(rows.map((row) => toJob(row, counts)));
    } catch (err) {
      fail(res, err, "Failed to load career jobs");
    }
  });

  app.post("/api/admin/careers", authMiddleware, async (req, res) => {
    try {
      const fields = readFields(req.body || {}, { requireAll: true });
      fields.category = await matchCategory(fields.category);
      await assertNotDuplicate(fields.category, fields.title);
      fields.slug = await uniqueSlug(fields.slug || fields.title);
      fields.status = fields.status || "published";
      if (fields.position === undefined) {
        const [[{ max }]] = await db.query(
          "SELECT MAX(position) AS max FROM career_jobs WHERE category = ?",
          [fields.category],
        );
        fields.position = (max || 0) + 1;
      }

      const columns = Object.keys(fields);
      const [result] = await db.query(
        `INSERT INTO career_jobs (${columns.join(", ")}, created_at, updated_at) VALUES (${columns.map(() => "?").join(", ")}, NOW(), NOW())`,
        columns.map((c) => fields[c]),
      );
      res.status(201).json(toJob(await findJob(result.insertId), await applicationCounts()));
    } catch (err) {
      fail(res, err, "Failed to save career job");
    }
  });

  app.patch("/api/admin/careers/:id", authMiddleware, async (req, res) => {
    try {
      const job = await findJob(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found" });

      const fields = readFields(req.body || {}, { requireAll: false });
      if (fields.category) fields.category = await matchCategory(fields.category, job.id);
      if (fields.title || fields.category) {
        await assertNotDuplicate(
          fields.category || job.category,
          fields.title || job.title,
          job.id,
        );
      }
      // The web address only changes when it's edited on purpose, so shared links keep working.
      if ("slug" in fields) {
        fields.slug = await uniqueSlug(fields.slug || fields.title || job.title, job.id);
      }

      const columns = Object.keys(fields);
      if (columns.length) {
        await db.query(
          `UPDATE career_jobs SET ${columns.map((c) => `${c} = ?`).join(", ")}, updated_at = NOW() WHERE id = ?`,
          [...columns.map((c) => fields[c]), job.id],
        );
      }
      res.json(toJob(await findJob(job.id), await applicationCounts()));
    } catch (err) {
      fail(res, err, "Failed to update career job");
    }
  });

  app.post(
    "/api/admin/careers/:id/duplicate",
    authMiddleware,
    async (req, res) => {
      try {
        const job = await findJob(req.params.id);
        if (!job) return res.status(404).json({ error: "Job not found" });

        let title = `${job.title} (copy)`;
        for (let n = 2; n < 100; n++) {
          const [rows] = await db.query(
            "SELECT id FROM career_jobs WHERE category = ? AND title = ?",
            [job.category, title],
          );
          if (!rows.length) break;
          title = `${job.title} (copy ${n})`;
        }
        const [result] = await db.query(
          `INSERT INTO career_jobs (title, slug, category, location, type, experience, salary, summary, description, status, position, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, NOW(), NOW())`,
          [
            title.slice(0, TEXT_FIELDS.title),
            await uniqueSlug(title),
            job.category,
            job.location,
            job.type,
            job.experience,
            job.salary,
            job.summary,
            job.description,
            job.position + 1,
          ],
        );
        res.status(201).json(toJob(await findJob(result.insertId)));
      } catch (err) {
        fail(res, err, "Failed to duplicate career job");
      }
    },
  );

  const deleteJob = async (id, res) => {
    if (!id) return res.status(400).json({ error: "Job id is required." });
    try {
      const [result] = await db.query("DELETE FROM career_jobs WHERE id = ?", [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.json({ success: true });
    } catch (err) {
      fail(res, err, "Failed to delete career job");
    }
  };
  app.delete("/api/admin/careers/:id", authMiddleware, (req, res) =>
    deleteJob(req.params.id, res),
  );
  // Older admin builds send the id in the body.
  app.delete("/api/admin/careers", authMiddleware, (req, res) =>
    deleteJob(req.body?.id, res),
  );

  /* ── Set-up ── */

  // Adds the new columns to an existing career_jobs table and gives every
  // job a web address. Safe to run on every start, and by two servers at once.
  async function initCareers() {
    const [existing] = await db.query(
      "SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'career_jobs'",
    );
    const have = new Set(existing.map((c) => c.name.toLowerCase()));
    const add = [
      ["slug", "VARCHAR(120) NULL DEFAULT NULL AFTER title"],
      ["experience", "VARCHAR(60) NOT NULL DEFAULT ''"],
      ["salary", "VARCHAR(60) NOT NULL DEFAULT ''"],
      ["summary", "VARCHAR(300) NOT NULL DEFAULT ''"],
      ["status", "VARCHAR(20) NOT NULL DEFAULT 'published'"],
      ["position", "INT NOT NULL DEFAULT 0"],
    ];
    for (const [name, definition] of add) {
      if (have.has(name)) continue;
      try {
        await db.query(`ALTER TABLE career_jobs ADD COLUMN ${name} ${definition}`);
      } catch (err) {
        if (err.code !== "ER_DUP_FIELDNAME") throw err;
      }
    }
    const [missing] = await db.query(
      "SELECT id, title FROM career_jobs WHERE slug IS NULL OR slug = '' ORDER BY id",
    );
    for (const row of missing) {
      try {
        await db.query(
          // updated_at = updated_at keeps each job's real "last edited" time.
          "UPDATE career_jobs SET slug = ?, updated_at = updated_at WHERE id = ? AND (slug IS NULL OR slug = '')",
          [await uniqueSlug(row.title, row.id), row.id],
        );
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    const [indexes] = await db.query(
      "SHOW INDEX FROM career_jobs WHERE Key_name = 'idx_career_slug'",
    );
    if (!indexes.length) {
      try {
        await db.query("ALTER TABLE career_jobs ADD UNIQUE KEY idx_career_slug (slug)");
      } catch (err) {
        if (err.code !== "ER_DUP_KEYNAME") throw err;
      }
    }
  }

  return { initCareers };
};
