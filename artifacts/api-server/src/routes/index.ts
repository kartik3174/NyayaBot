import { Router, type IRouter } from "express";
import healthRouter from "./health";
import legalRouter from "./legal";
import casesRouter from "./cases";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(legalRouter);
router.use(casesRouter);
router.use(openaiRouter);

export default router;
