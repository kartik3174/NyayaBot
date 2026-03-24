import { Router, type IRouter } from "express";
import { db, casesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/cases", async (req, res) => {
  try {
    const userId = req.query.userId as string | undefined;

    let cases;
    if (userId) {
      cases = await db.select().from(casesTable).where(eq(casesTable.userId, userId));
    } else {
      cases = await db.select().from(casesTable);
    }

    res.json(cases);
  } catch (err) {
    req.log.error({ err }, "Error listing cases");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/cases", async (req, res) => {
  try {
    const { userId, title, description, caseType, riskLevel, location } = req.body as {
      userId: string;
      title: string;
      description: string;
      caseType: "fir" | "cybercrime" | "consumer" | "domestic_violence" | "traffic" | "property" | "other";
      riskLevel: "LOW" | "MEDIUM" | "HIGH";
      location?: string;
    };

    if (!userId || !title || !description || !caseType || !riskLevel) {
      res.status(400).json({ error: "userId, title, description, caseType, and riskLevel are required" });
      return;
    }

    const [newCase] = await db
      .insert(casesTable)
      .values({
        userId,
        title,
        description,
        caseType,
        riskLevel,
        location: location || null,
        status: "submitted",
      })
      .returning();

    res.status(201).json(newCase);
  } catch (err) {
    req.log.error({ err }, "Error creating case");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/cases/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid case ID" });
      return;
    }

    const [caseItem] = await db.select().from(casesTable).where(eq(casesTable.id, id));
    if (!caseItem) {
      res.status(404).json({ error: "Case not found" });
      return;
    }

    res.json(caseItem);
  } catch (err) {
    req.log.error({ err }, "Error fetching case");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/cases/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid case ID" });
      return;
    }

    const { status, title, description } = req.body as {
      status?: "submitted" | "in_progress" | "resolved";
      title?: string;
      description?: string;
    };

    const updateData: Record<string, string | Date> = {
      updatedAt: new Date(),
    };

    if (status) updateData.status = status;
    if (title) updateData.title = title;
    if (description) updateData.description = description;

    const [updated] = await db
      .update(casesTable)
      .set(updateData)
      .where(eq(casesTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Case not found" });
      return;
    }

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Error updating case");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
