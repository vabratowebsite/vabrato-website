import { media } from "./media";

// Headshots from www.vabrato.com/agents/<slug>/, shown until the agent
// uploads a photo in the console (agent_profiles.photo_path).
export const LIVE_AGENT_PHOTOS: Record<string, string> = {
  "mark-martinho": media("wp-content/uploads/2021/04/ad-agent.jpg"),
  "viv-kelvin": media("wp-content/uploads/2021/04/About-Viv-Photo-1-e1628279387895.jpg"),
  "shermaine-benolirao": media("wp-content/uploads/2026/07/Shermaine-Profile-Photo-767x1024.jpg"),
  "cedrick-velasco": media("wp-content/uploads/2021/09/cedrick-new-profile-1-819x1024.png"),
  "connie-gravagno": media("wp-content/uploads/2023/02/Connie-Nice-921x1024.jpg"),
  "rachanee-munar": media("wp-content/uploads/2022/09/Smilye-Me.jpg"),
};
