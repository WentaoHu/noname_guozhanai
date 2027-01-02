const recentGameLogLimit = 60;
function getRecentGameLog(sidebar) {
  const entries = [];
  for (let entry = sidebar?.firstElementChild; entry && entries.length < recentGameLogLimit; entry = entry.nextElementSibling) {
    entries.push(entry.textContent.trim());
  }
  return entries.reverse();
}
export {
  getRecentGameLog,
  recentGameLogLimit
};
