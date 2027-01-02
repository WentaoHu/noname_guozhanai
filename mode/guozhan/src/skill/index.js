import { observation } from "../ai/knowledge/index.js";
import { applyStandaloneSkillAudio } from "../character/standaloneSkillAudio.js";
import { applyGeneralSkillAudio } from "../character/generalAudio.js";
import character from "./character/index.js";

const skills = { ...character, _gz_response_memory: observation };
applyStandaloneSkillAudio(skills);
applyGeneralSkillAudio(skills);
export default skills;
