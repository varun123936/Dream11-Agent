const test = require('node:test');
const assert = require('node:assert/strict');
const { AIMessage, HumanMessage } = require('@langchain/core/messages');
const { ChatOllama } = require('@langchain/ollama');
const {
  buildChatGraph,
  buildChatTools,
  createChatModel,
  getDataTypes,
  addDemoWarning,
  answerChat,
  isFantasyTeamRequest
} = require('../src/services/chat.service');
const matchService = require('../src/services/match.service');
const playerService = require('../src/services/player.service');
const scoutingService = require('../src/services/scouting.service');
const pitchService = require('../src/services/pitch.service');

test('creates an Ollama chat model with the configured model and base URL', t => {
  const envKeys = ['AI_PROVIDER', 'OLLAMA_MODEL', 'OLLAMA_BASE_URL'];
  const previousValues = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  t.after(() => {
    for (const key of envKeys) {
      if (previousValues[key] === undefined) delete process.env[key];
      else process.env[key] = previousValues[key];
    }
  });

  process.env.AI_PROVIDER = 'ollama';
  process.env.OLLAMA_MODEL = 'qwen2.5:3b';
  process.env.OLLAMA_BASE_URL = 'http://localhost:11434';

  const model = createChatModel();

  assert.ok(model instanceof ChatOllama);
  assert.equal(model.model, 'qwen2.5:3b');
  assert.equal(model.baseUrl, 'http://localhost:11434');
});

const context = {
  match: { match_id: 1, team1_code: 'RCB', team2_code: 'GT' },
  squads: [{
    player_id: 1,
    player_name: 'Virat Kohli',
    team_code: 'RCB',
    primary_role: 'BATTER',
    selection_type: 'STARTING_XI',
    is_wicketkeeper: 0,
    availability_status: 'AVAILABLE'
  }],
  playerStats: [{
    player_id: 1,
    player_name: 'Virat Kohli',
    team_code: 'RCB',
    primary_role: 'BATTER',
    matches_played: 10,
    runs_scored: 520,
    batting_average: '65.00',
    strike_rate: '145.00',
    wickets_taken: 0,
    bowling_average: null,
    economy_rate: null,
    recent_fantasy_points: [78, 65],
    data_type: 'DEMO'
  }],
  scoutingNotes: [],
  pitchReport: null
};

function stubMatchDatabase(t) {
  const originals = {
    getMatchById: matchService.getMatchById,
    getSquads: matchService.getSquads,
    getPlayerStats: playerService.getPlayerStats,
    getScoutingNotes: scoutingService.getScoutingNotes,
    getPitchReport: pitchService.getPitchReport
  };
  t.after(() => {
    Object.assign(matchService, {
      getMatchById: originals.getMatchById,
      getSquads: originals.getSquads
    });
    playerService.getPlayerStats = originals.getPlayerStats;
    scoutingService.getScoutingNotes = originals.getScoutingNotes;
    pitchService.getPitchReport = originals.getPitchReport;
  });

  matchService.getMatchById = async () => ({
    match_id: 1,
    team1_code: 'RCB',
    team2_code: 'GT',
    venue: 'Ahmedabad',
    match_date: '2026-05-31'
  });
  matchService.getSquads = async () => context.squads;
  playerService.getPlayerStats = async () => context.playerStats;
  scoutingService.getScoutingNotes = async () => context.scoutingNotes;
  pitchService.getPitchReport = async () => context.pitchReport;
}

test('builds the four database-evidence tools with their stable names', () => {
  const tools = buildChatTools(1, context);

  assert.deepEqual(tools.map(item => item.name), [
    'get_match_squads',
    'get_player_stats',
    'search_form',
    'get_pitch_report'
  ]);
});

test('player stats tool preserves demo provenance and nullable statistics', async () => {
  const statsTool = buildChatTools(1, context)[1];
  const result = JSON.parse(await statsTool.invoke({}));

  assert.equal(result.players[0].statistics.data_type, 'DEMO');
  assert.equal(result.players[0].statistics.bowling_average, null);
});

test('returns DEMO evidence type and adds an explicit warning when needed', () => {
  const dataTypes = getDataTypes(context);

  assert.deepEqual(dataTypes, ['DEMO']);
  assert.match(addDemoWarning('Kohli has 520 runs.', dataTypes), /DEMO data warning/);
  assert.equal(
    addDemoWarning('This uses DEMO evidence.', dataTypes),
    'This uses DEMO evidence.'
  );
});

test('LangGraph runs a selected tool before returning the final answer', async () => {
  const tools = buildChatTools(1, context);
  let invocation = 0;
  const model = {
    bindTools(boundTools) {
      assert.deepEqual(boundTools.map(item => item.name), tools.map(item => item.name));
      return {
        async invoke(messages) {
          invocation += 1;
          if (invocation === 1) {
            return new AIMessage({
              content: '',
              tool_calls: [{
                name: 'get_player_stats',
                args: {},
                id: 'stats-call',
                type: 'tool_call'
              }]
            });
          }
          assert.ok(messages.some(message => message._getType?.() === 'tool'));
          return new AIMessage({ content: 'The available DEMO data lists 520 runs.' });
        }
      };
    }
  };
  const graph = buildChatGraph(tools, model);
  const result = await graph.invoke({ messages: [new HumanMessage('How many runs?')] });

  assert.equal(invocation, 2);
  assert.equal(result.messages.at(-1).content, 'The available DEMO data lists 520 runs.');
  assert.ok(result.messages.some(message => message.name === 'get_player_stats'));
});

test('retries provider tool_use_failed using locally gathered evidence without tool calling', async t => {
  stubMatchDatabase(t);

  let finalModelCalls = 0;
  const model = {
    bindTools() {
      return {
        async invoke() {
          const error = new Error(
            '400 {"error":{"code":"tool_use_failed","failed_generation":"get_player_stats<|channel|>commentary"}}'
          );
          error.status = 400;
          error.error = { error: { code: 'tool_use_failed' } };
          throw error;
        }
      };
    },
    async invoke(messages) {
      finalModelCalls += 1;
      const evidence = messages.at(-1);
      assert.match(evidence.content, /get_player_stats/);
      assert.match(evidence.content, /Virat Kohli/);
      return new AIMessage({ content: 'This suggestion uses demo evidence.' });
    }
  };

  const result = await answerChat({
    match_id: 1,
    conversation_id: 'fallback-test',
    message: 'Summarize the match evidence',
    history: []
  }, model);

  assert.equal(finalModelCalls, 1);
  assert.equal(result.conversation_id, 'fallback-test');
  assert.match(result.answer, /demo evidence/i);
  assert.deepEqual(result.tools_used, [
    'get_match_squads',
    'get_player_stats',
    'search_form',
    'get_pitch_report'
  ]);
  assert.deepEqual(result.data_types, ['DEMO']);
});

test('fantasy XI requests use local squad and stats evidence without Groq tool calls', async t => {
  stubMatchDatabase(t);
  assert.equal(isFantasyTeamRequest('Generate dream 11 squad'), true);

  let boundModelUsed = false;
  const model = {
    bindTools() {
      boundModelUsed = true;
      throw new Error('Fantasy team flow should not bind model tools');
    },
    async invoke(messages) {
      const evidence = messages.at(-1);
      assert.match(evidence.content, /get_match_squads/);
      assert.match(evidence.content, /get_player_stats/);
      assert.match(evidence.content, /Virat Kohli/);
      return new AIMessage({ content: 'Provisional XI based on DEMO evidence.' });
    }
  };

  const result = await answerChat({
    match_id: 1,
    conversation_id: 'xi-test',
    message: 'Generate dream 11 squad',
    history: []
  }, model);

  assert.equal(boundModelUsed, false);
  assert.deepEqual(result.tools_used, ['get_match_squads', 'get_player_stats']);
  assert.deepEqual(result.data_types, ['DEMO']);
});
