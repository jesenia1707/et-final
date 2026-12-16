function pathSafeFilename(filename) {
  return (
    String(filename)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w.-]/g, "_")
      .slice(0, 180) || "documento"
  );
}

module.exports = { pathSafeFilename };
