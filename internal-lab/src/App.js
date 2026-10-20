  import React, { useState } from "react";
function App() {
  const data={India:"New Delhi",USA:"Washington DC",Japan:"Tokyo",France:"Paris",Australia:"Canberra"};
  const [country,setCountry]=useState("");

  return (
    <div>
      <select value={country} onChange={e=>setCountry(e.target.value)}>
        <option value="">--Select--</option>
        {Object.keys(data).map(c=><option key={c} value={c}>{c}</option>)}
      </select>
      {country && <p style={{color:"blue",fontSize:"18px"}}>Capital: {data[country]}</p>}
    </div>
  );
}

export default App;
