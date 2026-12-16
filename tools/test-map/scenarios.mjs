export function storyOf(files, descriptions) {
  return Object.entries(descriptions).flatMap(([path, description]) =>
    files.filter((file) => file.file === path).map((file) => ({ ...file, description })),
  );
}
