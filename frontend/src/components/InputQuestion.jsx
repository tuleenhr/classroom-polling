
const InputQuestion = ({ question }) => {
    const
    return (
        <div className="question">
            <h3> {question} </h3>
            <div className="form-group">
                <label className="form-label">Username / email</label>
                <input
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="..."
                />
            </div>
        </div>
    );
}
export default InputQuestion
