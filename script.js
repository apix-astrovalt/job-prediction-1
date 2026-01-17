// Load district data from JSON file
let stateDistrictData = {};
let districtData = {};

// Load the JSON data
fetch('st.json')
  .then(response => response.json())
  .then(data => {
    stateDistrictData = data;
    // Generate sample demographic data for all districts
    generateDistrictData();
  })
  .catch(error => console.error('Error loading district data:', error));

// Generate demographic data for all districts
function generateDistrictData() {
  stateDistrictData.states.forEach(state => {
    state.districts.forEach(district => {
      // Generate realistic demographic data based on district type
      const isMetro = ['Mumbai City', 'Central Delhi', 'Bengaluru (Bangalore) Urban', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune'].includes(district);
      const isUrban = district.includes('Urban') || district.includes('City') || isMetro;
      
      let basePopulation;
      if (isMetro) {
        basePopulation = Math.random() * 8000000 + 2000000; // 2M-10M
      } else if (isUrban) {
        basePopulation = Math.random() * 3000000 + 500000; // 500K-3.5M
      } else {
        basePopulation = Math.random() * 2000000 + 200000; // 200K-2.2M
      }
      
      districtData[district] = {
        age0_5: Math.round(basePopulation * 0.08),
        age5_17: Math.round(basePopulation * 0.25),
        age18plus: Math.round(basePopulation * 0.67)
      };
    });
  });
}

async function predictJobDemand() {
  const pin = document.getElementById('pincode').value.trim();
  if (!/^\d{6}$/.test(pin)) {
    alert('Please enter a valid 6-digit Indian PIN code.');
    return;
  }

  let district = 'Unknown';

  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
    const data = await response.json();

    if (data[0]?.Status === "Success" && data[0].PostOffice?.length > 0) {
      district = data[0].PostOffice[0].District.trim();
    } else {
      alert('PIN code not found or invalid.');
      return;
    }
  } catch (err) {
    alert('Error connecting to PIN code API. Please try again.');
    return;
  }

  // Normalize district name variations and find match
  const districtKey = Object.keys(districtData).find(key => {
    const keyLower = key.toLowerCase();
    const districtLower = district.toLowerCase();
    return keyLower.includes(districtLower) || 
           districtLower.includes(keyLower) ||
           keyLower.replace(/[\s\-()]/g, '') === districtLower.replace(/[\s\-()]/g, '');
  }) || district;

  if (!districtData[districtKey]) {
    document.getElementById('districtName').textContent = district;
    document.getElementById('result').innerHTML += '<p style="color:#ff6b6b; margin-top:15px;">District data is being generated. Please try again in a moment.</p>';
    document.getElementById('result').style.display = 'block';
    return;
  }

  const ages = districtData[districtKey];

  // Current Index
  const currentIndex = (0.60 * ages.age18plus) + (0.25 * ages.age5_17) + (0.15 * ages.age0_5);

  // Simple future projection (5 years ahead): age shift + modest growth
  const growth = 1.01 ** 5; // ~5% growth over 5 years
  const futureAge0_5   = ages.age0_5   * growth * 1.1; // new births/growth
  const futureAge5_17  = (ages.age0_5 * 0.8 + ages.age5_17) * growth; // shift younger group
  const futureAge18plus = (ages.age5_17 * 0.8 + ages.age18plus) * growth; // shift to working age
  const futureIndex = (0.60 * futureAge18plus) + (0.25 * futureAge5_17) + (0.15 * futureAge0_5);

  const classify = (idx) => {
    if (idx > 8000000) return { text: 'High', class: 'high' };
    if (idx > 3000000) return { text: 'Medium', class: 'medium' };
    return { text: 'Low', class: 'low' };
  };

  const currClass = classify(currentIndex);
  const futClass  = classify(futureIndex);

  document.getElementById('districtName').textContent = district;
  document.getElementById('currentIndex').textContent = Math.round(currentIndex).toLocaleString();
  document.getElementById('currentClass').textContent = `(${currClass.text})`;
  document.getElementById('currentClass').className = currClass.class;
  document.getElementById('futureIndex').textContent = Math.round(futureIndex).toLocaleString();
  document.getElementById('futureClass').textContent = `(${futClass.text})`;
  document.getElementById('futureClass').className = futClass.class;

  // Draw pie chart
  const ctx = document.getElementById('ageChart').getContext('2d');
  if (window.myChart) window.myChart.destroy(); // clear previous
  window.myChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: ['0–5 years', '5–17 years', '18+ years'],
      datasets: [{
        data: [ages.age0_5, ages.age5_17, ages.age18plus],
        backgroundColor: ['#ff6384', '#36a2eb', '#ffce56'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'top' } }
    }
  });

  document.getElementById('result').style.display = 'block';
}