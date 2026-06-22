import { useState, useRef, useEffect } from "react";
import { LuChevronDown } from "react-icons/lu";

/**
 * CustomDropdown
 * Replaces native HTML <select> elements with a premium, glassmorphic dropdown list.
 * 
 * Props:
 * - value: Selected value
 * - onChange: Callback when selection changes
 * - options: Array of strings OR objects { value, label, icon }
 * - disabled: Disable the dropdown
 * - placeholder: Placeholder text when no value is selected
 */
export default function CustomDropdown({
    value,
    onChange,
    options = [],
    disabled = false,
    placeholder = "Select an option",
    className = ""
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const containerRef = useRef(null);

    // Normalize options list into objects
    const normalizedOptions = options.map(opt => {
        if (typeof opt === "object" && opt !== null) {
            return {
                value: opt.value ?? "",
                label: opt.label ?? opt.value ?? "",
                icon: opt.icon ?? null
            };
        }
        return {
            value: opt,
            label: opt,
            icon: null
        };
    });

    const selectedOption = normalizedOptions.find(opt => opt.value === value);

    // Toggle dropdown
    const handleToggle = () => {
        if (disabled) return;
        setIsOpen(!isOpen);
    };

    // Close dropdown
    const close = () => {
        setIsOpen(false);
        setHighlightedIndex(-1);
    };

    // Click outside listener
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                close();
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Scroll active item into view
    useEffect(() => {
        if (isOpen && highlightedIndex >= 0) {
            const panel = containerRef.current?.querySelector(".custom-dropdown-panel");
            const item = panel?.querySelectorAll(".custom-dropdown-item")[highlightedIndex];
            if (panel && item) {
                const panelTop = panel.scrollTop;
                const panelBottom = panelTop + panel.clientHeight;
                const itemTop = item.offsetTop;
                const itemBottom = itemTop + item.clientHeight;

                if (itemTop < panelTop) {
                    panel.scrollTop = itemTop;
                } else if (itemBottom > panelBottom) {
                    panel.scrollTop = itemBottom - panel.clientHeight;
                }
            }
        }
    }, [highlightedIndex, isOpen]);

    // Keyboard controls
    const handleKeyDown = (e) => {
        if (disabled) return;

        if (!isOpen) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIsOpen(true);
                // Highlight selected item or first item
                const idx = normalizedOptions.findIndex(opt => opt.value === value);
                setHighlightedIndex(idx >= 0 ? idx : 0);
            }
            return;
        }

        switch (e.key) {
            case "ArrowDown":
                e.preventDefault();
                setHighlightedIndex(prev => (prev + 1) % normalizedOptions.length);
                break;
            case "ArrowUp":
                e.preventDefault();
                setHighlightedIndex(prev => (prev - 1 + normalizedOptions.length) % normalizedOptions.length);
                break;
            case "Enter":
            case " ":
                e.preventDefault();
                if (highlightedIndex >= 0 && highlightedIndex < normalizedOptions.length) {
                    onChange(normalizedOptions[highlightedIndex].value);
                }
                close();
                break;
            case "Escape":
            case "Tab":
                close();
                break;
            default:
                break;
        }
    };

    return (
        <div 
            ref={containerRef} 
            className={`custom-dropdown-container ${className}`} 
            style={{ position: "relative", width: "100%" }}
            onKeyDown={handleKeyDown}
        >
            <button
                type="button"
                className={`custom-dropdown-trigger ${isOpen ? "open" : ""} ${disabled ? "disabled" : ""}`}
                onClick={handleToggle}
                disabled={disabled}
                style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: disabled ? "not-allowed" : "pointer"
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedOption?.icon && (
                        <span className="dropdown-item-icon" style={{ display: "inline-flex", alignItems: "center" }}>
                            {selectedOption.icon}
                        </span>
                    )}
                    <span>{selectedOption ? selectedOption.label : placeholder}</span>
                </div>
                <LuChevronDown 
                    size={16} 
                    style={{ 
                        transition: "transform 0.2s ease", 
                        transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                        color: "var(--text-secondary)",
                        flexShrink: 0
                    }} 
                />
            </button>

            {isOpen && (
                <div 
                    className="custom-dropdown-panel"
                    style={{
                        position: "absolute",
                        left: 0,
                        right: 0,
                        overflowY: "auto"
                    }}
                >
                    {normalizedOptions.length === 0 ? (
                        <div style={{ padding: "12px 16px", color: "var(--text-tertiary)", fontSize: 13, textAlign: "center" }}>
                            No options available
                        </div>
                    ) : (
                        normalizedOptions.map((opt, idx) => {
                            const isSelected = opt.value === value;
                            const isHighlighted = idx === highlightedIndex;
                            return (
                                <div
                                    key={opt.value + "-" + idx}
                                    className={`custom-dropdown-item ${isSelected ? "selected" : ""} ${isHighlighted ? "highlighted" : ""}`}
                                    onClick={() => {
                                        onChange(opt.value);
                                        close();
                                    }}
                                    onMouseEnter={() => setHighlightedIndex(idx)}
                                >
                                    {opt.icon && (
                                        <span className="dropdown-item-icon" style={{ display: "inline-flex", alignItems: "center" }}>
                                            {opt.icon}
                                        </span>
                                    )}
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                        {opt.label}
                                    </span>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}
