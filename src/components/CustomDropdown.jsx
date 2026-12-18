import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { LuChevronDown, LuChevronUp, LuPlus, LuX } from "react-icons/lu";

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
 * - className: Additional CSS class name
 * - allowCustom: Boolean to show "+ Add Custom" option at the bottom
 * - onAddCustom: Callback (customName) => Promise<string | void> | void
 * - customActionLabel: Custom button label (default: "+ Add Custom Category")
 * - customPlaceholder: Input placeholder for custom entry (default: "New category name...")
 */
export default function CustomDropdown({
    value,
    onChange,
    options = [],
    disabled = false,
    placeholder = "Select an option",
    className = "",
    allowCustom = false,
    onAddCustom = null,
    customActionLabel = "+ Add Custom Category",
    customPlaceholder = "New category name..."
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [dropDirection, setDropDirection] = useState("down"); // "down" | "up"
    const [panelCoords, setPanelCoords] = useState({ top: 0, bottom: 0, left: 0, width: 0, maxHeight: 280 });
    const [isAddingCustom, setIsAddingCustom] = useState(false);
    const [customInput, setCustomInput] = useState("");
    const [isSubmittingCustom, setIsSubmittingCustom] = useState(false);

    const containerRef = useRef(null);
    const triggerRef = useRef(null);
    const panelRef = useRef(null);
    const customInputRef = useRef(null);

    const showCustomOption = allowCustom || typeof onAddCustom === "function";

    // Normalize options list into objects
    const normalizedOptions = useMemo(() => {
        return options.map(opt => {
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
    }, [options]);

    const selectedOption = normalizedOptions.find(opt => opt.value === value);

    // Calculate dropdown position and avoid viewport overflow
    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const customExtraHeight = showCustomOption ? 48 : 0;
        const estHeight = Math.min(normalizedOptions.length * 44 + 16 + customExtraHeight, 320);
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;

        // Drop up if not enough space below AND more space above
        const shouldDropUp = spaceBelow < estHeight && spaceAbove > spaceBelow;
        const dir = shouldDropUp ? "up" : "down";
        setDropDirection(dir);

        const availableSpace = shouldDropUp ? spaceAbove - 16 : spaceBelow - 16;
        const maxHeight = Math.max(140, Math.min(320, availableSpace));

        setPanelCoords({
            top: rect.bottom + 6,
            bottom: window.innerHeight - rect.top + 6,
            left: rect.left,
            width: rect.width,
            maxHeight,
            dropDirection: dir
        });
    }, [normalizedOptions.length, showCustomOption]);

    // Close dropdown
    const close = useCallback(() => {
        setIsOpen(false);
        setHighlightedIndex(-1);
        setIsAddingCustom(false);
        setCustomInput("");
    }, []);

    // Toggle dropdown
    const handleToggle = () => {
        if (disabled) return;
        if (!isOpen) {
            updatePosition();
            const idx = normalizedOptions.findIndex(opt => opt.value === value);
            setHighlightedIndex(idx >= 0 ? idx : 0);
            setIsAddingCustom(false);
            setCustomInput("");
            setIsOpen(true);
        } else {
            close();
        }
    };

    // Keep position updated on scroll and resize
    useEffect(() => {
        if (!isOpen) return;
        updatePosition();

        const handleScrollOrResize = () => {
            updatePosition();
        };

        window.addEventListener("scroll", handleScrollOrResize, true);
        window.addEventListener("resize", handleScrollOrResize);

        return () => {
            window.removeEventListener("scroll", handleScrollOrResize, true);
            window.removeEventListener("resize", handleScrollOrResize);
        };
    }, [isOpen, updatePosition]);

    // Focus input when revealing custom text input
    useEffect(() => {
        if (isAddingCustom && customInputRef.current) {
            customInputRef.current.focus();
        }
    }, [isAddingCustom]);

    // Click outside listener (checking both trigger container and portaled panel)
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (e) => {
            if (
                containerRef.current && !containerRef.current.contains(e.target) &&
                panelRef.current && !panelRef.current.contains(e.target)
            ) {
                close();
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [isOpen, close]);

    // Scroll active item into view
    useEffect(() => {
        if (isOpen && highlightedIndex >= 0 && panelRef.current && !isAddingCustom) {
            const panel = panelRef.current;
            const item = panel.querySelectorAll(".custom-dropdown-item")[highlightedIndex];
            if (item) {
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
    }, [highlightedIndex, isOpen, isAddingCustom]);

    // Keyboard controls
    const handleKeyDown = (e) => {
        if (disabled) return;

        if (!isOpen) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                updatePosition();
                const idx = normalizedOptions.findIndex(opt => opt.value === value);
                setHighlightedIndex(idx >= 0 ? idx : 0);
                setIsAddingCustom(false);
                setCustomInput("");
                setIsOpen(true);
            }
            return;
        }

        if (isAddingCustom) return; // Allow normal input typing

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
                e.preventDefault();
                close();
                break;
            case "Tab":
                close();
                break;
            default:
                break;
        }
    };

    // Confirm new custom category
    const handleConfirmCustom = async (e) => {
        if (e) e.stopPropagation();
        const trimmed = customInput.trim();
        if (!trimmed) return;

        setIsSubmittingCustom(true);
        try {
            if (onAddCustom) {
                const result = await onAddCustom(trimmed);
                onChange(result || trimmed);
            } else {
                onChange(trimmed);
            }
            close();
        } catch (err) {
            console.error("Failed to add custom option:", err);
        } finally {
            setIsSubmittingCustom(false);
        }
    };

    const handleCustomInputKeyDown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
            e.preventDefault();
            handleConfirmCustom();
        } else if (e.key === "Escape") {
            e.preventDefault();
            setIsAddingCustom(false);
            setCustomInput("");
        }
    };

    const panelElement = isOpen && typeof document !== "undefined" ? createPortal(
        <div 
            ref={panelRef}
            className={`custom-dropdown-panel ${panelCoords.dropDirection === "up" ? "drop-up" : "drop-down"}`}
            style={{
                position: "fixed",
                left: `${panelCoords.left}px`,
                width: `${panelCoords.width}px`,
                maxHeight: `${panelCoords.maxHeight}px`,
                ...(panelCoords.dropDirection === "up"
                    ? { bottom: `${panelCoords.bottom}px`, transformOrigin: "bottom center" }
                    : { top: `${panelCoords.top}px`, transformOrigin: "top center" }
                ),
                zIndex: 99999,
            }}
            onKeyDown={handleKeyDown}
        >
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {normalizedOptions.length === 0 && !showCustomOption ? (
                    <div style={{ padding: "12px 16px", color: "var(--text-tertiary)", fontSize: 13, textAlign: "center" }}>
                        No options available
                    </div>
                ) : (
                    normalizedOptions.map((opt, idx) => {
                        const isSelected = opt.value === value;
                        const isHighlighted = idx === highlightedIndex && !isAddingCustom;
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

                {/* Custom Option Action / Inline Input Form */}
                {showCustomOption && (
                    <div style={{ borderTop: "1px solid var(--card-border)", marginTop: 4, paddingTop: 4 }}>
                        {!isAddingCustom ? (
                            <button
                                type="button"
                                className="custom-dropdown-add-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsAddingCustom(true);
                                    setCustomInput("");
                                }}
                                style={{
                                    width: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    padding: "10px 14px",
                                    border: "none",
                                    background: "transparent",
                                    color: "var(--primary)",
                                    fontWeight: 700,
                                    fontSize: 13,
                                    cursor: "pointer",
                                    borderRadius: 8,
                                    transition: "all 0.15s ease",
                                    textAlign: "left"
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(99, 102, 241, 0.1)"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                            >
                                <LuPlus size={15} style={{ flexShrink: 0 }} />
                                <span>{customActionLabel}</span>
                            </button>
                        ) : (
                            <div
                                className="custom-dropdown-add-form"
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                    padding: "4px 6px",
                                    background: "var(--input-bg)",
                                    borderRadius: 8,
                                    border: "1px solid var(--card-border)",
                                }}
                            >
                                <input
                                    ref={customInputRef}
                                    type="text"
                                    value={customInput}
                                    onChange={(e) => setCustomInput(e.target.value)}
                                    onKeyDown={handleCustomInputKeyDown}
                                    placeholder={customPlaceholder}
                                    disabled={isSubmittingCustom}
                                    style={{
                                        flex: 1,
                                        padding: "8px 10px",
                                        background: "var(--card-bg)",
                                        border: "1px solid var(--primary)",
                                        borderRadius: 6,
                                        color: "var(--text-primary)",
                                        fontSize: 13,
                                        outline: "none",
                                        boxSizing: "border-box",
                                        minWidth: 0,
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={handleConfirmCustom}
                                    disabled={!customInput.trim() || isSubmittingCustom}
                                    style={{
                                        padding: "8px 12px",
                                        background: "var(--primary-gradient)",
                                        border: "none",
                                        borderRadius: 6,
                                        color: "#FFFFFF",
                                        fontWeight: 700,
                                        fontSize: 12,
                                        cursor: customInput.trim() && !isSubmittingCustom ? "pointer" : "not-allowed",
                                        opacity: customInput.trim() && !isSubmittingCustom ? 1 : 0.5,
                                        whiteSpace: "nowrap",
                                        flexShrink: 0
                                    }}
                                >
                                    {isSubmittingCustom ? "Adding..." : "Add"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsAddingCustom(false);
                                        setCustomInput("");
                                    }}
                                    disabled={isSubmittingCustom}
                                    style={{
                                        width: 28,
                                        height: 28,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        background: "transparent",
                                        border: "none",
                                        color: "var(--text-tertiary)",
                                        borderRadius: 6,
                                        cursor: "pointer",
                                        flexShrink: 0
                                    }}
                                    onMouseEnter={(e) => { e.currentTarget.style.color = "var(--danger)"; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-tertiary)"; }}
                                    title="Cancel"
                                >
                                    <LuX size={15} />
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>,
        document.body
    ) : null;

    return (
        <div 
            ref={containerRef} 
            className={`custom-dropdown-container ${className}`} 
            style={{ position: "relative", width: "100%" }}
            onKeyDown={handleKeyDown}
        >
            <button
                ref={triggerRef}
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
                <span style={{ 
                    transition: "transform 0.2s ease", 
                    transform: isOpen ? (dropDirection === "up" ? "rotate(-180deg)" : "rotate(180deg)") : "rotate(0deg)",
                    color: "var(--text-secondary)",
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center"
                }}>
                    {dropDirection === "up" ? <LuChevronUp size={16} /> : <LuChevronDown size={16} />}
                </span>
            </button>

            {panelElement}
        </div>
    );
}
