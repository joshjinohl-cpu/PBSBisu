"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function DebugSchema() {
  const [columns, setColumns] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function check() {
      const { data, error } = await supabase.from("users").select("*").limit(1);
      if (error) {
        setError(error);
      } else if (data && data.length > 0) {
        setColumns(Object.keys(data[0]));
      } else {
        setColumns(["No data found in users table"]);
      }
    }
    check();
  }, []);

  return (
    <div style={{ padding: 20 }}>
      <h1>Users Table Columns</h1>
      {error && <pre style={{ color: "red" }}>{JSON.stringify(error, null, 2)}</pre>}
      <ul>
        {columns.map(c => <li key={c}>{c}</li>)}
      </ul>
    </div>
  );
}
