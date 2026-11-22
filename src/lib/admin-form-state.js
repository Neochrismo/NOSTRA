export function synchronizeDecision(selection, options) {
  const optionsKey = JSON.stringify(options.map((option) => option.value));
  if (selection?.optionsKey === optionsKey) return selection;
  return {
    optionsKey,
    value: options.some((option) => option.value === selection?.value)
      ? selection.value
      : options[0]?.value || "",
  };
}

export function changeCatalogueField(
  fields,
  name,
  value,
  { editing = false, slugEdited = false } = {},
) {
  return {
    ...fields,
    [name]: value,
    ...(name === "name" && !editing && !slugEdited
      ? {
          slug: value
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
        }
      : {}),
  };
}
