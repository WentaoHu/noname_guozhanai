import { applyStandaloneSkillAudio } from "../character/standaloneSkillAudio.js";
import { applyGeneralSkillAudio } from "../character/generalAudio.js";
import character from "./character/index.js";

const skills = { ...character };
applyStandaloneSkillAudio(skills);
applyGeneralSkillAudio(skills);
export default skills;
