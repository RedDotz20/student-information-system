try {
  const accent = localStorage.getItem("accent");
  if (accent) document.documentElement.dataset.accent = accent;
} catch {}
