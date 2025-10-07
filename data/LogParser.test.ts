/**
 * Simple tests for LogParser
 * Run with: npm run test (or execute directly with ts-node)
 */

import { LogParser } from './LogParser';
import type { LogEntry } from '../models';

// Test utilities
function assert(condition: boolean, message: string) {
	if (!condition) {
		throw new Error(`Assertion failed: ${message}`);
	}
}

function assertEquals(actual: any, expected: any, message: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		console.error('Expected:', expected);
		console.error('Actual:', actual);
		throw new Error(`Assertion failed: ${message}`);
	}
}

// Test 1: Parse empty string
function testParseEmptyString() {
	console.log('Test 1: Parse empty string');
	const result = LogParser.parseLogsSection('');
	assert(result === null, 'Empty string should return null');
	console.log('✓ Passed');
}

// Test 2: Parse content without logs section
function testParseNoLogsSection() {
	console.log('\nTest 2: Parse content without logs section');
	const content = '# My Note\n\nSome content here.';
	const result = LogParser.parseLogsSection(content);
	assert(result === null, 'Content without logs section should return null');
	console.log('✓ Passed');
}

// Test 3: Parse valid logs section with multiple entries
function testParseValidLogsSection() {
	console.log('\nTest 3: Parse valid logs section with multiple entries');

	const content = `# My Note

<logs>
timestamp: 2024-10-08T14:30:00.000Z
---
First log entry

timestamp: 2024-10-08T15:45:00.000Z
---
Second log entry
</logs>

More content below.`;

	const section = LogParser.parseLogsSection(content);
	assert(section !== null, 'Should find logs section');
	assert(section!.startOffset > 0, 'Should have valid start offset');
	assert(section!.endOffset > section!.startOffset, 'End offset should be after start');

	const entries = LogParser.parseLogEntries(section!.content);
	assert(entries.length === 2, 'Should parse 2 entries');
	assertEquals(entries[0].message, 'First log entry', 'First entry message');
	assertEquals(entries[1].message, 'Second log entry', 'Second entry message');
	assertEquals(entries[0].timestamp, '2024-10-08T14:30:00.000Z', 'First entry timestamp');
	assertEquals(entries[1].timestamp, '2024-10-08T15:45:00.000Z', 'Second entry timestamp');

	console.log('✓ Passed');
}

// Test 4: Parse empty logs section
function testParseEmptyLogsSection() {
	console.log('\nTest 4: Parse empty logs section');

	const content = `<logs>
</logs>`;

	const section = LogParser.parseLogsSection(content);
	assert(section !== null, 'Should find logs section');

	const entries = LogParser.parseLogEntries(section!.content);
	assert(entries.length === 0, 'Empty logs section should have 0 entries');

	console.log('✓ Passed');
}

// Test 5: Serialize a log entry
function testSerializeLogEntry() {
	console.log('\nTest 5: Serialize a log entry');

	const entry: LogEntry = {
		timestamp: '2024-10-08T16:00:00.000Z',
		message: 'Test log message',
		metadata: {}
	};

	const serialized = LogParser.serializeLogEntry(entry);
	assert(serialized.includes('timestamp: 2024-10-08T16:00:00.000Z'), 'Should include timestamp');
	assert(serialized.includes('---'), 'Should include separator');
	assert(serialized.includes('Test log message'), 'Should include message');

	console.log('✓ Passed');
}

// Test 6: Create logs section with entries
function testCreateLogsSection() {
	console.log('\nTest 6: Create logs section with entries');

	const entries: LogEntry[] = [
		{
			timestamp: '2024-10-08T14:00:00.000Z',
			message: 'First entry',
			metadata: {}
		},
		{
			timestamp: '2024-10-08T15:00:00.000Z',
			message: 'Second entry',
			metadata: {}
		}
	];

	const logsSection = LogParser.createLogsSection(entries);
	assert(logsSection.startsWith('<logs>'), 'Should start with <logs>');
	assert(logsSection.endsWith('</logs>'), 'Should end with </logs>');
	assert(logsSection.includes('First entry'), 'Should include first entry');
	assert(logsSection.includes('Second entry'), 'Should include second entry');

	console.log('✓ Passed');
}

// Test 7: Create empty logs section
function testCreateEmptyLogsSection() {
	console.log('\nTest 7: Create empty logs section');

	const logsSection = LogParser.createLogsSection([]);
	assertEquals(logsSection, '<logs>\n</logs>', 'Empty section format');

	console.log('✓ Passed');
}

// Test 8: Insert log entry into content without logs section
function testInsertIntoNewSection() {
	console.log('\nTest 8: Insert log entry into content without logs section');

	const content = '# My Note\n\nSome content.';
	const entry: LogEntry = {
		timestamp: '2024-10-08T16:00:00.000Z',
		message: 'New log entry',
		metadata: {}
	};

	const updated = LogParser.insertLogEntry(content, entry);
	assert(updated.includes('<logs>'), 'Should add logs section');
	assert(updated.includes('New log entry'), 'Should include new entry');
	assert(updated.startsWith(content), 'Should preserve original content');

	console.log('✓ Passed');
}

// Test 9: Insert log entry into existing logs section (end)
function testInsertIntoExistingSectionEnd() {
	console.log('\nTest 9: Insert log entry into existing logs section (end)');

	const content = `# My Note

<logs>
timestamp: 2024-10-08T14:00:00.000Z
---
Existing entry
</logs>`;

	const entry: LogEntry = {
		timestamp: '2024-10-08T16:00:00.000Z',
		message: 'New entry at end',
		metadata: {}
	};

	const updated = LogParser.insertLogEntry(content, entry, 'end');
	assert(updated.includes('Existing entry'), 'Should preserve existing entry');
	assert(updated.includes('New entry at end'), 'Should add new entry');

	// Verify order: existing should come before new
	const existingIndex = updated.indexOf('Existing entry');
	const newIndex = updated.indexOf('New entry at end');
	assert(existingIndex < newIndex, 'New entry should be after existing');

	console.log('✓ Passed');
}

// Test 10: Insert log entry into existing logs section (start)
function testInsertIntoExistingSectionStart() {
	console.log('\nTest 10: Insert log entry into existing logs section (start)');

	const content = `# My Note

<logs>
timestamp: 2024-10-08T14:00:00.000Z
---
Existing entry
</logs>`;

	const entry: LogEntry = {
		timestamp: '2024-10-08T16:00:00.000Z',
		message: 'New entry at start',
		metadata: {}
	};

	const updated = LogParser.insertLogEntry(content, entry, 'start');
	assert(updated.includes('Existing entry'), 'Should preserve existing entry');
	assert(updated.includes('New entry at start'), 'Should add new entry');

	// Verify order: new should come before existing
	const newIndex = updated.indexOf('New entry at start');
	const existingIndex = updated.indexOf('Existing entry');
	assert(newIndex < existingIndex, 'New entry should be before existing');

	console.log('✓ Passed');
}

// Test 11: Round-trip test (serialize then parse)
function testRoundTrip() {
	console.log('\nTest 11: Round-trip test (serialize then parse)');

	const originalEntries: LogEntry[] = [
		{
			timestamp: '2024-10-08T14:00:00.000Z',
			message: 'First entry',
			metadata: {}
		},
		{
			timestamp: '2024-10-08T15:00:00.000Z',
			message: 'Second entry',
			metadata: {}
		}
	];

	// Serialize
	const logsSection = LogParser.createLogsSection(originalEntries);

	// Parse back
	const section = LogParser.parseLogsSection(logsSection);
	assert(section !== null, 'Should parse created section');

	const parsedEntries = LogParser.parseLogEntries(section!.content);
	assert(parsedEntries.length === originalEntries.length, 'Should have same number of entries');
	assertEquals(parsedEntries[0].message, originalEntries[0].message, 'First message matches');
	assertEquals(parsedEntries[1].message, originalEntries[1].message, 'Second message matches');

	console.log('✓ Passed');
}

// Run all tests
async function runTests() {
	console.log('Running LogParser Tests...\n');
	console.log('='.repeat(50));

	try {
		testParseEmptyString();
		testParseNoLogsSection();
		testParseValidLogsSection();
		testParseEmptyLogsSection();
		testSerializeLogEntry();
		testCreateLogsSection();
		testCreateEmptyLogsSection();
		testInsertIntoNewSection();
		testInsertIntoExistingSectionEnd();
		testInsertIntoExistingSectionStart();
		testRoundTrip();

		console.log('\n' + '='.repeat(50));
		console.log('All tests passed! ✓');
	} catch (error) {
		console.log('\n' + '='.repeat(50));
		console.error('Test failed! ✗');
		console.error(error);
		process.exit(1);
	}
}

// Run tests if this file is executed directly
if (require.main === module) {
	runTests();
}
