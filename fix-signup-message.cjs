const fs = require('fs');
let code = fs.readFileSync('src/pages/Login.tsx', 'utf8');

if (!code.includes('const [successMessage, setSuccessMessage]')) {
    code = code.replace(
        "const [error, setError] = useState('');",
        "const [error, setError] = useState('');\n  const [successMessage, setSuccessMessage] = useState('');"
    );
    
    code = code.replace(
        "setError('');",
        "setError('');\n    setSuccessMessage('');"
    );

    code = code.replace(
        "if (error) throw error;",
        `if (error) throw error;
        if (!data.session && data.user) {
          setSuccessMessage('Registration successful! Please check your email to verify your account.');
        }`
    );

    code = code.replace(
        "{error && (",
        `{successMessage && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded mb-4">
              {successMessage}
            </div>
          )}
          {error && (`
    );
    
    fs.writeFileSync('src/pages/Login.tsx', code);
}
