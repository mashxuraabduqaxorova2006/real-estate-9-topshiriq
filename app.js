// EstateChain DApp Logic

const CONTRACT_ABI = [
  "function registerProperty(string memory _name, string memory _category, string memory _location, string memory _docHash) public returns (uint256)",
  "function listProperty(uint256 _id, uint256 _price) public",
  "function buyProperty(uint256 _id) public payable",
  "function getPropertyHistory(uint256 _id) public view returns (tuple(address from, address to, uint256 price, uint256 timestamp)[])",
  "function getPropertyDetails(uint256 _id) public view returns (tuple(uint256 id, string name, string category, string location, string documentHash, address owner, uint256 price, bool isForSale, uint256 registeredAt))",
  "function nextPropertyId() public view returns (uint256)",
  "function grantAccess(uint256 _id, address _viewer) public"
];

let provider, signer, contract, userAddress;
let contractAddress = localStorage.getItem('estatechain_contract') || "";

window.onload = () => {
    if (window.ethereum) {
        document.getElementById('connectBtn').addEventListener('click', connectWallet);
    }
    // Load data if ulli
    if (contractAddress) {
        // We will call updates after connection
    }
};

async function connectWallet() {
    try {
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        provider = new ethers.providers.Web3Provider(window.ethereum);
        signer = provider.getSigner();
        userAddress = await signer.getAddress();
        
        document.getElementById('connectBtn').textContent = shortAddr(userAddress);
        
        if (contractAddress) {
            initContract();
            loadMarketplace();
            loadMyAssets();
        }
        showToast("Hamyon muvaffaqiyatli ulandi!");
    } catch (err) {
        showToast("Ulanishda xatolik: " + err.message);
    }
}

function initContract() {
    contract = new ethers.Contract(contractAddress, CONTRACT_ABI, signer);
}

function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    event.currentTarget.classList.add('active');
}

// 1. Register Property
async function registerProperty() {
    if (!contract) return showToast("Avval hamyonni ulang!");
    const name = document.getElementById('propName').value;
    const cat = document.getElementById('propCat').value;
    const loc = document.getElementById('propLoc').value;
    const doc = document.getElementById('propDoc').value;

    try {
        const tx = await contract.registerProperty(name, cat, loc, doc);
        showToast("Mulk ro'yxatga olinmoqda...");
        await tx.wait();
        showToast("Mulk muvaffaqiyatli ro'yxatdan o'tdi! ✅");
        loadMyAssets();
    } catch (err) { showToast(err.message); }
}

// 2. List for Sale
async function listProperty() {
    if (!contract) return;
    const id = document.getElementById('listId').value;
    const price = document.getElementById('listPrice').value;

    try {
        const tx = await contract.listProperty(id, ethers.utils.parseEther(price));
        showToast("Sotuvga qo'yilmoqda...");
        await tx.wait();
        showToast("Mulk sotuvga chiqarildi! 🏦");
        document.getElementById('listModal').style.display = 'none';
        loadMyAssets();
        loadMarketplace();
    } catch (err) { showToast(err.message); }
}

// 3. Buy Property
async function buyProperty(id, price) {
    if (!contract) return;
    try {
        const tx = await contract.buyProperty(id, { value: price });
        showToast("Sotib olish amalga oshirilmoqda...");
        await tx.wait();
        showToast("Tabriklaymiz! Siz yangi mulk egasisiz! 🏠");
        loadMarketplace();
        loadMyAssets();
    } catch (err) { showToast(err.message); }
}

// 4. Load Data
async function loadMarketplace() {
    const grid = document.getElementById('marketGrid');
    grid.innerHTML = "";
    try {
        const count = await contract.nextPropertyId();
        for (let i = 0; i < count; i++) {
            const p = await contract.getPropertyDetails(i);
            if (p.isForSale && p.owner.toLowerCase() !== userAddress.toLowerCase()) {
                grid.innerHTML += renderCard(p, true);
            }
        }
    } catch (err) { console.error(err); }
}

async function loadMyAssets() {
    const grid = document.getElementById('myAssetsGrid');
    grid.innerHTML = "";
    try {
        const count = await contract.nextPropertyId();
        for (let i = 0; i < count; i++) {
            const p = await contract.getPropertyDetails(i);
            if (p.owner.toLowerCase() === userAddress.toLowerCase()) {
                grid.innerHTML += renderCard(p, false);
            }
        }
    } catch (err) { console.error(err); }
}

function renderCard(p, isMarket) {
    const icons = { "Hovli Uy": "🏡", "Kvartira": "🏢", "Yer Maydoni": "🌱", "Ofis": "💼" };
    return `
        <div class="property-card">
            <div class="card-img">
                <span class="card-badge">${p.isForSale ? 'Sotuvda' : 'Shaxsiy'}</span>
                ${icons[p.category] || "🏠"}
            </div>
            <div class="card-body">
                <div class="card-cat">${p.category}</div>
                <h3 class="card-title">${p.name}</h3>
                <div class="card-loc">📍 ${p.location}</div>
                <div class="card-footer">
                    <div class="card-price">${p.isForSale ? ethers.utils.formatEther(p.price) : '---'} <span>ETH</span></div>
                    ${isMarket 
                        ? `<button class="btn btn-primary" onclick="buyProperty(${p.id}, '${p.price}')">Sotib Olish</button>`
                        : `<button class="btn btn-gold" onclick="openListModal(${p.id})">Sotish</button>`
                    }
                </div>
            </div>
        </div>
    `;
}

// 5. Audit History
async function loadHistory() {
    const id = document.getElementById('auditId').value;
    const view = document.getElementById('historyView');
    try {
        const history = await contract.getPropertyHistory(id);
        view.innerHTML = history.map(h => `
            <div class="history-item">
                <div>
                   <p style="font-size:0.8rem; color:var(--text-light)">${h.from === '0x0000000000000000000000000000000000000000' ? 'Ro\'yxatdan o\'tdi' : 'Transfer'}</p>
                   <div class="hist-addr">${shortAddr(h.to)}</div>
                </div>
                <div style="text-align:right">
                   <p style="font-weight:700">${h.price > 0 ? ethers.utils.formatEther(h.price) + ' ETH' : '---'}</p>
                   <p style="font-size:0.75rem">${new Date(h.timestamp.toNumber()*1000).toLocaleDateString()}</p>
                </div>
            </div>
        `).reverse().join('');
    } catch (err) { showToast("ID topilmadi!"); }
}

function openListModal(id) {
    document.getElementById('listId').value = id;
    document.getElementById('listModal').style.display = 'block';
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

function shortAddr(a) { return a.slice(0, 6) + "..." + a.slice(-4); }

function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 3000);
}

// Admin helper
window.setContract = (addr) => {
    localStorage.setItem('estatechain_contract', addr);
    contractAddress = addr;
    if (signer) {
        initContract();
        loadMarketplace();
        loadMyAssets();
    }
    showToast("Kontrakt saqlandi: " + addr);
};
