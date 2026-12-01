// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title QoreStamp
 * @notice A post-quantum-proof timestamp registry. Anyone can stamp a keccak256
 *         content hash on QoreChain: the chain stores who stamped it, when, and
 *         an optional memo. Because every QoreChain transaction carries a hybrid
 *         ML-DSA-87 (FIPS 204) signature, a stamp is a commitment that survives
 *         a future quantum adversary breaking the classical signature alone.
 */
contract QoreStamp {
    struct Stamp {
        address stamper;     // who placed the stamp
        uint64  timestamp;   // block timestamp
        uint64  blockNumber; // block number
        string  memo;        // optional human-readable note
    }

    /// @notice contentHash => stamp record.
    mapping(bytes32 => Stamp) private _stamps;
    /// @notice every stamped hash, in order.
    bytes32[] private _all;

    /// @notice Emitted when a new content hash is stamped.
    event Stamped(bytes32 indexed contentHash, address indexed stamper, uint64 timestamp, string memo);

    /// @notice The deployer, kept for provenance.
    address public immutable deployer;

    constructor() {
        deployer = msg.sender;
    }

    /**
     * @notice Stamp a content hash. Re-stamping the same hash refreshes nothing:
     *         the first stamp wins (immutability is the point).
     * @param contentHash keccak256 of the content being committed to.
     * @param memo        optional note (kept short to save gas).
     * @return index the ordinal position of this stamp in the registry.
     */
    function stamp(bytes32 contentHash, string calldata memo) external returns (uint256 index) {
        require(contentHash != bytes32(0), "QoreStamp: zero hash");
        require(_stamps[contentHash].stamper == address(0), "QoreStamp: already stamped");

        _stamps[contentHash] = Stamp({
            stamper: msg.sender,
            timestamp: uint64(block.timestamp),
            blockNumber: uint64(block.number),
            memo: memo
        });
        index = _all.length;
        _all.push(contentHash);
        emit Stamped(contentHash, msg.sender, uint64(block.timestamp), memo);
    }

    /**
     * @notice Verify a hash and read its stamp.
     * @return exists true when the hash has been stamped.
     * @return stamper the address that placed the stamp.
     * @return timestamp the block timestamp of the stamp.
     * @return blockNumber the block number of the stamp.
     * @return memo the memo stored with the stamp.
     */
    function verify(bytes32 contentHash)
        external
        view
        returns (bool exists, address stamper, uint64 timestamp, uint64 blockNumber, string memory memo)
    {
        Stamp storage s = _stamps[contentHash];
        exists = s.stamper != address(0);
        return (exists, s.stamper, s.timestamp, s.blockNumber, s.memo);
    }

    /// @notice How many hashes have been stamped.
    function totalStamps() external view returns (uint256) {
        return _all.length;
    }

    /// @notice The i-th stamped hash (order of stamping).
    function stampAt(uint256 i) external view returns (bytes32) {
        require(i < _all.length, "QoreStamp: out of range");
        return _all[i];
    }
}
