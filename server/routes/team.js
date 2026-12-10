/*
  Team members: shown on the website's About page, managed in Admin > Team.

  GET    /api/team              public, visible members only
  GET    /api/admin/team        all members
  POST   /api/admin/team        create (multipart, optional "photo")
  PATCH  /api/admin/team/:id    update (multipart; removePhoto=1 clears the photo)
  DELETE /api/admin/team/:id
*/
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const sharp = require("sharp");

const SEED_DIR = path.join(__dirname, "..", "seed", "team");
const SEED_MEMBERS = [
  { name: "Anadhu", role: "Brand Strategist", file: "anadhu.webp" },
  { name: "Sony", role: "Lead Designer", file: "sony.webp" },
  { name: "Amal P Anil", role: "Creative Developer", file: "amal.webp" },
];

class InputError extends Error {}

module.exports = function registerTeamRoutes(
  app,
  { db, authMiddleware, upload, uploadDir, legacyUploadDirs = [] },
) {
  const teamDir = path.join(uploadDir, "team");
  fs.mkdirSync(teamDir, { recursive: true });

  const toMember = (row) => ({
    id: row.id,
    name: row.name,
    role: row.role,
    photo: row.photo || "",
    position: row.position,
    visible: !!row.visible,
  });

  const findMember = async (id) => {
    const [rows] = await db.query("SELECT * FROM team_members WHERE id = ?", [
      id,
    ]);
    return rows[0];
  };

  // Return upload problems (too large, wrong type) as JSON, not an HTML page.
  const uploadPhoto = (req, res, next) =>
    upload.single("photo")(req, res, (err) => {
      if (!err) return next();
      const tooLarge =
        err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE";
      res.status(400).json({
        error: tooLarge ? "The photo must be smaller than 10 MB." : err.message,
      });
    });

  const savePhoto = async (file) => {
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.webp`;
    let image;
    try {
      image = await sharp(file.buffer)
        .rotate() // respect the phone's orientation flag
        .resize({
          width: 900,
          height: 900,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw new InputError("That photo couldn't be read. Try another image.");
    }
    await fs.promises.writeFile(path.join(teamDir, fileName), image);
    return `/uploads/team/${fileName}`;
  };

  const removePhoto = async (photo) => {
    if (!photo || !photo.startsWith("/uploads/team/")) return;
    try {
      // Keep the file while any other member still uses it.
      const [[{ count }]] = await db.query(
        "SELECT COUNT(*) AS count FROM team_members WHERE photo = ?",
        [photo],
      );
      if (count > 0) return;
    } catch (err) {
      console.error("Couldn't check team photo use:", err.message);
      return;
    }
    // The photo may be in the main uploads folder or an older one.
    for (const dir of [teamDir, ...legacyUploadDirs.map((d) => path.join(d, "team"))]) {
      try {
        await fs.promises.unlink(path.join(dir, path.basename(photo)));
      } catch (err) {
        if (err.code !== "ENOENT") {
          console.error("Couldn't remove team photo:", err.message);
        }
      }
    }
  };

  const readText = (value, label) => {
    const text = typeof value === "string" ? value.trim() : "";
    if (!text) throw new InputError(`${label} is required.`);
    if (text.length > 100) {
      throw new InputError(`${label} must be 100 characters or fewer.`);
    }
    return text;
  };

  const readPosition = (value) => {
    const position = Number(value);
    if (!Number.isInteger(position) || position < 0 || position > 9999) {
      throw new InputError(
        "Display order must be a whole number from 0 to 9999.",
      );
    }
    return position;
  };

  const readVisible = (value) => (value === "1" || value === "true" ? 1 : 0);

  const fail = (res, err, message) => {
    if (err instanceof InputError) {
      return res.status(400).json({ error: err.message });
    }
    console.error(`${message}:`, err);
    return res.status(500).json({ error: message });
  };

  app.get("/api/team", async (req, res) => {
    try {
      const [rows] = await db.query(
        "SELECT * FROM team_members WHERE visible = 1 ORDER BY position ASC, id ASC",
      );
      res.json(rows.map(toMember));
    } catch (err) {
      fail(res, err, "Failed to fetch team");
    }
  });

  app.get("/api/admin/team", authMiddleware, async (req, res) => {
    try {
      const [rows] = await db.query(
        "SELECT * FROM team_members ORDER BY position ASC, id ASC",
      );
      res.json(rows.map(toMember));
    } catch (err) {
      fail(res, err, "Failed to fetch team");
    }
  });

  app.post("/api/admin/team", authMiddleware, uploadPhoto, async (req, res) => {
    let newPhoto = "";
    let saved = false;
    try {
      const body = req.body || {};
      const name = readText(body.name, "Name");
      const role = readText(body.role, "Role");
      const visible =
        body.visible === undefined ? 1 : readVisible(body.visible);

      let position;
      if (body.position !== undefined && body.position !== "") {
        position = readPosition(body.position);
      } else {
        const [[{ max }]] = await db.query(
          "SELECT MAX(position) AS max FROM team_members",
        );
        position = (max || 0) + 1;
      }

      if (req.file) newPhoto = await savePhoto(req.file);
      const [result] = await db.query(
        "INSERT INTO team_members (name, role, photo, position, visible) VALUES (?, ?, ?, ?, ?)",
        [name, role, newPhoto, position, visible],
      );
      saved = true;
      res.status(201).json(toMember(await findMember(result.insertId)));
    } catch (err) {
      // Only discard the new photo if the database never started using it.
      if (!saved) await removePhoto(newPhoto);
      fail(res, err, "Failed to add team member");
    }
  });

  app.patch(
    "/api/admin/team/:id",
    authMiddleware,
    uploadPhoto,
    async (req, res) => {
      let newPhoto = "";
      let saved = false;
      try {
        const member = await findMember(req.params.id);
        if (!member) {
          return res.status(404).json({ error: "Team member not found" });
        }

        const body = req.body || {};
        const name =
          body.name === undefined ? member.name : readText(body.name, "Name");
        const role =
          body.role === undefined ? member.role : readText(body.role, "Role");
        const position =
          body.position === undefined || body.position === ""
            ? member.position
            : readPosition(body.position);
        const visible =
          body.visible === undefined
            ? member.visible
            : readVisible(body.visible);

        if (req.file) newPhoto = await savePhoto(req.file);
        const photo =
          newPhoto || (body.removePhoto === "1" ? "" : member.photo);

        await db.query(
          "UPDATE team_members SET name = ?, role = ?, photo = ?, position = ?, visible = ? WHERE id = ?",
          [name, role, photo, position, visible, member.id],
        );
        saved = true;
        if (photo !== member.photo) await removePhoto(member.photo);
        res.json(toMember(await findMember(member.id)));
      } catch (err) {
        if (!saved) await removePhoto(newPhoto);
        fail(res, err, "Failed to update team member");
      }
    },
  );

  app.delete("/api/admin/team/:id", authMiddleware, async (req, res) => {
    try {
      const member = await findMember(req.params.id);
      if (!member) {
        return res.status(404).json({ error: "Team member not found" });
      }
      await db.query("DELETE FROM team_members WHERE id = ?", [member.id]);
      await removePhoto(member.photo);
      res.json({ success: true });
    } catch (err) {
      fail(res, err, "Failed to delete team member");
    }
  });

  // Creates the table. The current team is added only by whichever process
  // creates it: deleting everyone later doesn't bring them back on a restart,
  // and two servers starting together can't both add them. (That's why this
  // isn't CREATE TABLE IF NOT EXISTS: MySQL lets exactly one CREATE succeed.)
  async function initTeam() {
    try {
      await db.query(`CREATE TABLE team_members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        role VARCHAR(100) NOT NULL,
        photo VARCHAR(500) NOT NULL DEFAULT '',
        position INT NOT NULL DEFAULT 0,
        visible TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )`);
    } catch (err) {
      if (err.code === "ER_TABLE_EXISTS_ERROR") return;
      throw err;
    }

    const values = [];
    for (const [index, member] of SEED_MEMBERS.entries()) {
      let photo = "";
      try {
        const fileName = `seed-${member.file}`;
        await fs.promises.copyFile(
          path.join(SEED_DIR, member.file),
          path.join(teamDir, fileName),
        );
        photo = `/uploads/team/${fileName}`;
      } catch (err) {
        console.error(`Couldn't copy photo for ${member.name}:`, err.message);
      }
      values.push([member.name, member.role, photo, index + 1, 1]);
    }
    await db.query(
      "INSERT INTO team_members (name, role, photo, position, visible) VALUES ?",
      [values],
    );
  }

  return { initTeam };
};
