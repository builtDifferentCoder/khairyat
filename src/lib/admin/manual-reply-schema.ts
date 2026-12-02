import { z } from "zod";

export const manualAnswer = z.enum(["fine", "help", "none"]);
