import './ksa-type.css'

/** The letter of a KSA's type, in its color. */
export const Type = ({ type }: { type: string | undefined }) => <span className="ksa-type" data-type={type}>{type}</span>
