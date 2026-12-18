export function samples() {
  const date = (n) => new Date(Date.now() + n * 86400000);
  return [
    ["Field recorder", "Audio", "Sam Rivera", -2],
    ["Mirrorless camera", "Camera"],
    ["Travel tripod", "Accessory", "Eli Chen", 3],
    ["Studio headphones", "Audio"],
    ["Editing laptop", "Computer", "Alex Reed", 0],
    ["USB-C dock", "Accessory"],
    ["Wireless microphone", "Audio", "Jo Lane", 5],
    ["Wide-angle lens", "Camera"],
  ].map(([name, category, borrower, n], i) => ({
    name,
    category,
    tag: "RD-10" + (i + 1),
    current: borrower
      ? { borrower, due: date(n).toISOString().slice(0, 10), out: date(-6) }
      : null,
  }));
}
