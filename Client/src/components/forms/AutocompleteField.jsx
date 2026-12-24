import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";

export function AutocompleteField({
  id,
  name,
  value,
  options,
  placeholder,
  disabled = false,
  required = true,
  inputMode,
  showAll = false, // short lists: show every option on focus and match any part of the text
  onChange,
  ...inputProps // e.g. aria-invalid / aria-describedby from the form
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = `${id}-suggestions`;

  const matches = useMemo(() => {
    const query = value.trim().toLocaleLowerCase();
    if (showAll) {
      const isChosen = options.some((option) => option.toLocaleLowerCase() === query);
      return !query || isChosen
        ? options
        : options.filter((option) => option.toLocaleLowerCase().includes(query));
    }
    if (!query) return [];

    return options.filter((option) =>
      option.toLocaleLowerCase().startsWith(query),
    );
  }, [options, value, showAll]);

  function chooseOption(option) {
    onChange(option);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown" && matches.length) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => (current + 1) % matches.length);
    } else if (event.key === "ArrowUp" && matches.length) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) =>
        current <= 0 ? matches.length - 1 : current - 1,
      );
    } else if (event.key === "Enter" && isOpen && matches.length) {
      event.preventDefault();
      const exactMatch = matches.findIndex(
        (option) => option.toLocaleLowerCase() === value.trim().toLocaleLowerCase(),
      );
      const optionIndex = activeIndex >= 0 ? activeIndex : exactMatch;

      if (optionIndex >= 0) {
        chooseOption(matches[optionIndex]);
      }
    } else if (event.key === "Tab") {
      // Let Tab move to the next field; just close the list
      setIsOpen(false);
      setActiveIndex(-1);
    } else if (event.key === "Escape" && isOpen && matches.length) {
      // Only close the suggestions, not the dialog around this field
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type="text"
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={
          activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
        }
        onChange={(event) => {
          onChange(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => {
          if (showAll || value.trim()) setIsOpen(true);
        }}
        onClick={() => {
          if (showAll) setIsOpen(true);
        }}
        onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
        onKeyDown={handleKeyDown}
        required={required}
        className="h-10"
        {...inputProps}
      />

      {isOpen && matches.length > 0 && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {matches.map((option, index) => (
            <button
              key={option}
              id={`${listId}-option-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chooseOption(option)}
              className={`w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground ${
                index === activeIndex ? "bg-accent text-accent-foreground" : ""
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
