// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title BlacklistRegistry
 * @dev Smart contract for maintaining a decentralized blacklist of addresses
 * @notice This contract allows admin to manage a list of flagged addresses
 */
contract BlacklistRegistry {
    // Contract owner
    address public owner;
    
    // Mapping of blacklisted addresses
    mapping(address => bool) private blacklisted;
    
    // Mapping of address => reason for blacklisting
    mapping(address => string) private blacklistReasons;
    
    // Array to track all blacklisted addresses
    address[] private blacklistedAddresses;
    
    // Events
    event AddressBlacklisted(address indexed account, string reason, uint256 timestamp);
    event AddressWhitelisted(address indexed account, uint256 timestamp);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    
    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }
    
    /**
     * @dev Constructor sets the contract deployer as owner
     */
    constructor() {
        owner = msg.sender;
    }
    
    /**
     * @dev Add an address to the blacklist
     * @param _account Address to blacklist
     * @param _reason Reason for blacklisting
     */
    function addToBlacklist(address _account, string memory _reason) external onlyOwner {
        require(_account != address(0), "Cannot blacklist zero address");
        require(!blacklisted[_account], "Address already blacklisted");
        
        blacklisted[_account] = true;
        blacklistReasons[_account] = _reason;
        blacklistedAddresses.push(_account);
        
        emit AddressBlacklisted(_account, _reason, block.timestamp);
    }
    
    /**
     * @dev Remove an address from the blacklist
     * @param _account Address to whitelist
     */
    function removeFromBlacklist(address _account) external onlyOwner {
        require(blacklisted[_account], "Address not blacklisted");
        
        blacklisted[_account] = false;
        blacklistReasons[_account] = "";
        
        // Remove from array (expensive operation, consider alternatives for production)
        for (uint256 i = 0; i < blacklistedAddresses.length; i++) {
            if (blacklistedAddresses[i] == _account) {
                blacklistedAddresses[i] = blacklistedAddresses[blacklistedAddresses.length - 1];
                blacklistedAddresses.pop();
                break;
            }
        }
        
        emit AddressWhitelisted(_account, block.timestamp);
    }
    
    /**
     * @dev Check if an address is blacklisted (public read access)
     * @param _account Address to check
     * @return bool True if blacklisted
     */
    function isBlacklisted(address _account) external view returns (bool) {
        return blacklisted[_account];
    }
    
    /**
     * @dev Get the reason for blacklisting
     * @param _account Address to check
     * @return string Reason for blacklisting
     */
    function getBlacklistReason(address _account) external view returns (string memory) {
        require(blacklisted[_account], "Address not blacklisted");
        return blacklistReasons[_account];
    }
    
    /**
     * @dev Get all blacklisted addresses
     * @return address[] Array of blacklisted addresses
     */
    function getAllBlacklisted() external view returns (address[] memory) {
        return blacklistedAddresses;
    }
    
    /**
     * @dev Get total count of blacklisted addresses
     * @return uint256 Count
     */
    function getBlacklistCount() external view returns (uint256) {
        return blacklistedAddresses.length;
    }
    
    /**
     * @dev Transfer ownership to a new address
     * @param newOwner Address of new owner
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "New owner cannot be zero address");
        
        address oldOwner = owner;
        owner = newOwner;
        
        emit OwnershipTransferred(oldOwner, newOwner);
    }
    
    /**
     * @dev Batch add multiple addresses to blacklist
     * @param _accounts Array of addresses to blacklist
     * @param _reasons Array of reasons (must match length of _accounts)
     */
    function batchAddToBlacklist(
        address[] memory _accounts,
        string[] memory _reasons
    ) external onlyOwner {
        require(_accounts.length == _reasons.length, "Arrays length mismatch");
        require(_accounts.length > 0, "Empty array");
        
        for (uint256 i = 0; i < _accounts.length; i++) {
            if (!blacklisted[_accounts[i]] && _accounts[i] != address(0)) {
                blacklisted[_accounts[i]] = true;
                blacklistReasons[_accounts[i]] = _reasons[i];
                blacklistedAddresses.push(_accounts[i]);
                
                emit AddressBlacklisted(_accounts[i], _reasons[i], block.timestamp);
            }
        }
    }
}
