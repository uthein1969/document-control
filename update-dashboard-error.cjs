const fs = require('fs');
let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

content = content.replace(
  "const [loading, setLoading] = useState(true);",
  "const [loading, setLoading] = useState(true);\n  const [fetchError, setFetchError] = useState('');"
);

content = content.replace(
  "console.error(error);",
  "console.error(error);\n      setFetchError(error.message || 'Failed to load documents');"
);

content = content.replace(
  "<div className=\"overflow-x-auto\">",
  "{fetchError && (\n            <div className=\"p-4 mb-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg\">\n              Error: {fetchError}. This might be a database permissions (RLS) issue.\n            </div>\n          )}\n          <div className=\"overflow-x-auto\">"
);

fs.writeFileSync('src/pages/Dashboard.tsx', content);
