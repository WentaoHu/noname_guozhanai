import { applyGeneralSkillAudio } from "../character/generalAudio.js";
import character from "./character/index.js";

const skills = { ...character };
applyGeneralSkillAudio(skills);
export default skills;
