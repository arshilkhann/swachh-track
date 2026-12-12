#!/usr/bin/env pwsh
<#
  Comprehensive API Integration Test Script
  Tests all major endpoints and verifies correct responses
#>

$BASE_URL = "http://localhost:4000/api/v1"
$TOKEN = ""
$testsPassed = 0
$testsFailed = 0

function Test-Endpoint {
  param(
    [string]$Name,
    [string]$Method,
    [string]$Path,
    [object]$Body,
    [int]$ExpectedStatus = 200
  )
  
  try {
    $url = "$BASE_URL$Path"
    $headers = @{
      "Content-Type" = "application/json"
    }
    
    if ($TOKEN) {
      $headers["Authorization"] = "Bearer $TOKEN"
    }
    
    $params = @{
      Uri = $url
      Method = $Method
      Headers = $headers
      SkipCertificateCheck = $true
    }
    
    if ($Body) {
      $params["Body"] = $Body | ConvertTo-Json
    }
    
    $response = Invoke-WebRequest @params
    
    if ($response.StatusCode -eq $ExpectedStatus) {
      Write-Host "✅ PASS: $Name" -ForegroundColor Green
      $script:testsPassed++
      return $response.Content | ConvertFrom-Json
    } else {
      Write-Host "❌ FAIL: $Name (Expected $ExpectedStatus, got $($response.StatusCode))" -ForegroundColor Red
      $script:testsFailed++
      return $null
    }
  } catch {
    Write-Host "❌ ERROR: $Name - $($_.Exception.Message)" -ForegroundColor Red
    $script:testsFailed++
    return $null
  }
}

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "🧪 Swachh Track API Integration Tests" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# Test 1: Health Check
Write-Host "1️⃣  Health Check:" -ForegroundColor Yellow
Test-Endpoint "Health Check" "GET" "/health" | Out-Null

# Test 2: Login
Write-Host "`n2️⃣  Authentication:" -ForegroundColor Yellow
$loginResponse = Test-Endpoint "Login (Citizen)" "POST" "/auth/login" @{
  email = "priya.deshmukh@nashik.example"
  password = "password123"
} 201

if ($loginResponse -and $loginResponse.data.accessToken) {
  $script:TOKEN = $loginResponse.data.accessToken
  Write-Host "   Token acquired: $($TOKEN.Substring(0, 20))..." -ForegroundColor Cyan
}

# Test 3: Get Current User
Write-Host "`n3️⃣  User Management:" -ForegroundColor Yellow
Test-Endpoint "Get Current User" "GET" "/users/me" | Out-Null

# Test 4: Bootstrap Data
Write-Host "`n4️⃣  Master Data:" -ForegroundColor Yellow
Test-Endpoint "Get Bootstrap Data" "GET" "/master/bootstrap" | Out-Null

# Test 5: Complaints
Write-Host "`n5️⃣  Complaints:" -ForegroundColor Yellow
Test-Endpoint "List Complaints" "GET" "/complaints" | Out-Null
Test-Endpoint "Create Complaint" "POST" "/complaints" @{
  categoryKey = "overflow"
  categoryLabel = "Overflowing Bin"
  wasteType = "DRY"
  title = "Test Bin Overflow"
  description = "Testing complaint creation"
  ward = "Ward 01 - Central"
  area = "Market Area"
} 201 | Out-Null

# Test 6: Notifications
Write-Host "`n6️⃣  Notifications:" -ForegroundColor Yellow
Test-Endpoint "List Notifications" "GET" "/notifications" | Out-Null

# Test 7: Routes
Write-Host "`n7️⃣  Routes:" -ForegroundColor Yellow
Test-Endpoint "List Routes" "GET" "/routes" | Out-Null

# Test 8: Events
Write-Host "`n8️⃣  Events:" -ForegroundColor Yellow
Test-Endpoint "List Events" "GET" "/events" | Out-Null

# Test 9: Admin Users
Write-Host "`n9️⃣  Admin Users:" -ForegroundColor Yellow
Test-Endpoint "List Admin Users" "GET" "/admin/users" | Out-Null

# Test 10: Logout
Write-Host "`n🔟  Logout:" -ForegroundColor Yellow
Test-Endpoint "Logout" "POST" "/auth/logout" @{ refreshToken = "demo" } | Out-Null

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "📊 Test Results" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "✅ Passed: $testsPassed" -ForegroundColor Green
Write-Host "❌ Failed: $testsFailed" -ForegroundColor Red
Write-Host "📈 Total:  $($testsPassed + $testsFailed)" -ForegroundColor Cyan
Write-Host "`n========================================`n" -ForegroundColor Cyan

if ($testsFailed -eq 0) {
  Write-Host "🎉 All tests passed!" -ForegroundColor Green
  exit 0
} else {
  Write-Host "⚠️  Some tests failed. Check output above." -ForegroundColor Yellow
  exit 1
}
