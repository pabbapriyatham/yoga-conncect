import { Router } from "express";

import {
    getYogaStyles,
    getKarnatakaLocations,
    getServices,
    getConditions,
    getLanguages,
} from "../controllers/catalog.controller";

const router = Router();

router.get("/yoga-styles", getYogaStyles);

router.get("/locations", getKarnatakaLocations);
router.get("/services", getServices);

router.get("/conditions", getConditions);

router.get("/languages", getLanguages);

export default router;
