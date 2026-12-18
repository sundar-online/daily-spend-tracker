/**
 * SectionHeading — Consistent h3/h4 with a leading icon.
 *
 * Replaces the repeated pattern:
 *   <h3 style={{ fontWeight: 900, fontFamily: "var(--heading-family)", … }}>
 *     <LuSomeIcon /> Label Text
 *   </h3>
 *
 * Props:
 *  icon       {JSX}               Lucide icon element
 *  children   {ReactNode}         Heading text
 *  as         {"h3"|"h4"}         HTML element (default "h3")
 *  iconColor  {string?}           Icon color (default "var(--primary)")
 *  style      {object?}           Extra styles merged onto the element
 */
export default function SectionHeading({ icon, children, as: Tag = "h3", iconColor = "var(--primary)", style = {} }) {
    const baseStyle = {
        margin: 0,
        fontWeight: Tag === "h3" ? 900 : 800,
        fontSize: Tag === "h3" ? 18 : 15,
        fontFamily: "var(--heading-family)",
        display: "flex",
        alignItems: "center",
        gap: 10,
        ...style
    };

    return (
        <Tag style={baseStyle}>
            {icon && (
                <span style={{ color: iconColor, display: "flex", alignItems: "center" }}>
                    {icon}
                </span>
            )}
            {children}
        </Tag>
    );
}
