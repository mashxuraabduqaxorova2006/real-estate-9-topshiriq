// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title EstateChain - Decentralized Real Estate Registry
 * @notice 9-topshiriq: Ko'chmas mulk savdosi va ro'yxatga olish tizimi
 */
contract EstateChain {

    struct Property {
        uint256 id;
        string name;
        string category; // Uy, Yer, Ofis
        string location;
        string documentHash; // IPFS/Hash of legal docs
        address owner;
        uint256 price;
        bool isForSale;
        uint256 registeredAt;
    }

    struct HistoryRecord {
        address from;
        address to;
        uint256 price;
        uint256 timestamp;
    }

    uint256 public nextPropertyId;
    address public admin;

    mapping(uint256 => Property) public properties;
    mapping(uint256 => HistoryRecord[]) public ownershipHistory;
    mapping(uint256 => mapping(address => bool)) public documentAccess;

    event PropertyRegistered(uint256 indexed id, string name, address indexed owner);
    event PropertyListed(uint256 indexed id, uint256 price);
    event PropertySold(uint256 indexed id, address indexed from, address indexed to, uint256 price);
    event AccessGranted(uint256 indexed id, address indexed viewer);

    modifier onlyPropertyOwner(uint256 _id) {
        require(properties[_id].owner == msg.sender, "Siz mulk egasi emassiz!");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // 1. Ko'chmas mulkni ro'yxatdan o'tkazish
    function registerProperty(
        string memory _name,
        string memory _category,
        string memory _location,
        string memory _docHash
    ) public returns (uint256) {
        uint256 propId = nextPropertyId++;

        properties[propId] = Property({
            id: propId,
            name: _name,
            category: _category,
            location: _location,
            documentHash: _docHash,
            owner: msg.sender,
            price: 0,
            isForSale: false,
            registeredAt: block.timestamp
        });

        ownershipHistory[propId].push(HistoryRecord({
            from: address(0),
            to: msg.sender,
            price: 0,
            timestamp: block.timestamp
        }));

        emit PropertyRegistered(propId, _name, msg.sender);
        return propId;
    }

    // 2. Mulkni sotuvga qo'yish
    function listProperty(uint256 _id, uint256 _price) public onlyPropertyOwner(_id) {
        require(_price > 0, "Narx 0 dan katta bo'lishi kerak");
        properties[_id].price = _price;
        properties[_id].isForSale = true;
        emit PropertyListed(_id, _price);
    }

    // 3. Sotish yoki boshqa shaxsga o'tkazish
    function buyProperty(uint256 _id) public payable {
        Property storage prop = properties[_id];
        require(prop.isForSale, "Mulk sotilmaydi");
        require(msg.value >= prop.price, "Mablag' yetarli emas");
        require(prop.owner != msg.sender, "Siz allaqachon egasisiz");

        address previousOwner = prop.owner;
        uint256 salePrice = prop.price;

        // Egasini yangilash
        prop.owner = msg.sender;
        prop.isForSale = false;
        prop.price = 0;

        // Mablag'ni o'tkazish
        payable(previousOwner).transfer(msg.value);

        // Tarixga yozish
        ownershipHistory[_id].push(HistoryRecord({
            from: previousOwner,
            to: msg.sender,
            price: salePrice,
            timestamp: block.timestamp
        }));

        emit PropertySold(_id, previousOwner, msg.sender, salePrice);
    }

    // 4. Hujjatlarga kim kirishi mumkinligini belgilash
    function grantAccess(uint256 _id, address _viewer) public onlyPropertyOwner(_id) {
        documentAccess[_id][_viewer] = true;
        emit AccessGranted(_id, _viewer);
    }

    // Hujjatni ko'rish (faqat egasi yoki ruxsat berilganlar uchun)
    function getDocumentHash(uint256 _id) public view returns (string memory) {
        require(
            properties[_id].owner == msg.sender || 
            documentAccess[_id][msg.sender] || 
            msg.sender == admin, 
            "Ruxsat berilmagan!"
        );
        return properties[_id].documentHash;
    }

    // 5. Mulkning to'liq tarixi
    function getPropertyHistory(uint256 _id) public view returns (HistoryRecord[] memory) {
        return ownershipHistory[_id];
    }

    // Qidiruv uchun ma'lumotlar
    function getPropertyDetails(uint256 _id) public view returns (Property memory) {
        return properties[_id];
    }
}
