import { Stage } from "./stage.ts";
(globalThis as { makeStage?: () => Stage }).makeStage = () => new Stage();
