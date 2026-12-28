import { Select } from "@base-ui/react/select";
import { createRoot } from "react-dom/client";

// Keep the Base UI widget isolated from the plain DOM settings and page scripts.
function Typeface({ items, label, value, onChange }) {
  return (
    <Select.Root items={items} value={value} modal={false} onValueChange={onChange}>
      <Select.Label>{label}</Select.Label>
      <Select.Trigger className="font-trigger">
        <Select.Value />
        <Select.Icon className="font-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="font-position" align="end" sideOffset={5} alignItemWithTrigger={false}>
          <Select.Popup className="font-menu">
            <Select.List className="font-list">
              {items.map(item => (
                <Select.Item key={item.value} value={item.value} className="font-option">
                  <Select.ItemText style={{ fontFamily: item.family }}>{item.label}</Select.ItemText>
                  <Select.ItemIndicator className="font-icon">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7" /></svg>
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

globalThis.BoldletFontSelect = (element, fonts, label, systemLabel, onChange) => {
  const root = createRoot(element);
  const items = Object.entries(fonts).map(([value, family]) => ({
    value, family, label: value === "System" ? systemLabel : value,
  }));
  let current;
  return {
    sync(value) {
      if (current === value) return;
      current = value;
      root.render(<Typeface {...{items, label, value, onChange}} />);
    },
    dispose: () => root.unmount(),
  };
};
