interface OddsButtonProps {
  value: number | string
  type: "back" | "lay"
  onClick: () => void
  disabled?: boolean
  size?: number | string
}

const OddsButton = ({ value, type, onClick, disabled = false, size }: OddsButtonProps) => {
  return (
    <button
      onClick={onClick}
      className={`gd-odds ${type}`}
      style={{
        background: type === "back" ? "#EFF6FF" : "#FDF2F8",
        border: type === "back" ? "1px solid #BFDBFE" : "1px solid #FBCFE8",
        borderRadius: "11px",
        color: type === "back" ? "#2563EB" : "#DB2777",
        fontSize: "15px",
        fontWeight: "800",
        padding: "8px",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        flex: 1,
        width: "70px",
        height: "40px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "2px"
      }}
    >
      <div>{value}</div>
      {size && <div style={{ fontSize: "11px", opacity: 0.9 }}>{size}</div>}
    </button>
  )
}

export default OddsButton
